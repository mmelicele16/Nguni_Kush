import { randomUUID } from "node:crypto";
import type { DatabaseSync, SQLInputValue } from "node:sqlite";
import type {
  CategoryRevisionInput,
  ContentCategory,
  ContentMediaDataSource,
  ContentQuery,
  ContentRevision,
  InternalContentInput,
  InternalContentRecord,
  ManagedMedia,
  MediaMetadataInput,
  MediaQuery,
  MediaReviewInput,
  MediaRevision,
  MediaUploadInput,
} from "@/features/content-media/domain/models";
import { getDevelopmentDatabase } from "./sqlite-core.mjs";

const localUser = "Local development user (not authenticated)";
const localReviewer = "Local development reviewer (not authenticated)";
const organizationId = "development-organization";

type CategoryRow = { id: string; name: string; archived_at: string | null; created_at: string; updated_at: string };
type ContentRow = {
  id: string; scope: "organization" | "branch"; branch_id: string | null; title: string; body: string;
  category_id: string | null; category_name: string | null; status: "draft" | "archived"; created_at: string; updated_at: string; archived_at: string | null;
};
type ContentRevisionRow = { id: number; record_id: string; revision_number: number; action: string; actor: string; occurred_at: string; review_note: string; snapshot_json: string };
type MediaRow = {
  id: string; storage_key: string; original_filename: string; mime_type: ManagedMedia["mimeType"]; size_bytes: number;
  width: number; height: number; title: string; description: string; alt_text: string; scope: "organization" | "branch";
  branch_id: string | null; source_information: string; ownership_information: string;
  provenance: ManagedMedia["provenance"]; review_status: ManagedMedia["reviewStatus"]; status_before_archive: ManagedMedia["reviewStatus"] | null;
  review_note: string; reviewer: string; source_media_id: string | null; source_media_title: string | null;
  created_at: string; updated_at: string; archived_at: string | null;
};
type MediaRevisionRow = { id: number; media_id: string; revision_number: number; action: string; actor: string; occurred_at: string; review_note: string; snapshot_json: string };

export class ContentMediaReferenceError extends Error {
  constructor(message: string) { super(message); this.name = "ContentMediaReferenceError"; }
}

export class SqliteContentMediaDataSource implements ContentMediaDataSource {
  constructor(private readonly database: DatabaseSync = getDevelopmentDatabase()) {}

  async listCategories(includeArchived = false): Promise<readonly ContentCategory[]> {
    const rows = this.database.prepare(includeArchived
      ? "SELECT * FROM internal_categories ORDER BY name COLLATE NOCASE"
      : "SELECT * FROM internal_categories WHERE archived_at IS NULL ORDER BY name COLLATE NOCASE").all() as CategoryRow[];
    return rows.map(mapCategory);
  }

  async createCategory(input: CategoryRevisionInput, actor: string = localUser): Promise<ContentCategory> {
    const id = randomUUID(); const now = new Date().toISOString();
    this.transaction(() => {
      this.database.prepare("INSERT INTO internal_categories (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)").run(id, input.name, now, now);
      this.audit("organization", organizationId, "content.category_created", { name: { before: null, after: input.name } }, actor);
    });
    return this.getCategory(id)!;
  }

  async updateCategory(id: string, input: CategoryRevisionInput, actor: string = localUser): Promise<ContentCategory | null> {
    const before = this.getCategory(id, true);
    if (!before) return null;
    if (before.archived) throw new ContentMediaReferenceError("Restore the category before editing it.");
    if (before.name === input.name) return before;
    this.transaction(() => {
      this.database.prepare("UPDATE internal_categories SET name = ?, updated_at = ? WHERE id = ? AND archived_at IS NULL").run(input.name, new Date().toISOString(), id);
      this.audit("organization", organizationId, "content.category_updated", { name: { before: before.name, after: input.name } }, actor);
    });
    return this.getCategory(id, true);
  }

  async setCategoryArchived(id: string, archived: boolean, actor: string = localUser): Promise<ContentCategory | null> {
    const before = this.getCategory(id, true);
    if (!before) return null;
    if (before.archived === archived) return before;
    const now = new Date().toISOString();
    this.transaction(() => {
      this.database.prepare("UPDATE internal_categories SET archived_at = ?, updated_at = ? WHERE id = ?").run(archived ? now : null, now, id);
      this.audit("organization", organizationId, archived ? "content.category_archived" : "content.category_restored", { name: { before: before.name, after: before.name } }, actor);
    });
    return this.getCategory(id, true);
  }

  async listContent(query: ContentQuery = {}): Promise<readonly InternalContentRecord[]> {
    const { where, parameters } = buildContentFilter(query);
    const rows = this.database.prepare(`${contentSelect} WHERE ${where} ORDER BY c.updated_at DESC, c.id`).all(...parameters as SQLInputValue[]) as ContentRow[];
    return rows.map((row) => this.mapContent(row));
  }

  async getContent(id: string): Promise<InternalContentRecord | null> {
    const row = this.database.prepare(`${contentSelect} WHERE c.id = ?`).get(id) as ContentRow | undefined;
    return row ? this.mapContent(row) : null;
  }

  async createContent(input: InternalContentInput, actor: string = localUser): Promise<InternalContentRecord> {
    const id = randomUUID(); const now = new Date().toISOString();
    this.transaction(() => {
      this.assertAssociation(input.scope, input.branchId, input.categoryId);
      this.database.prepare("INSERT INTO internal_content_records (id, scope, branch_id, title, body, category_id, status, created_at, updated_at, archived_at) VALUES (?, ?, ?, ?, ?, ?, 'draft', ?, ?, NULL)")
        .run(id, input.scope, input.branchId, input.title, input.body, input.categoryId, now, now);
      this.replaceTags(id, input.tags);
      const after = contentSnapshot(input);
      this.writeContentRevision(id, "created", after, "", actor);
      this.auditContent(input.scope, input.branchId, "content.created", { record: { before: null, after } }, actor);
    });
    return (await this.getContent(id))!;
  }

  async updateContent(id: string, input: InternalContentInput, actor: string = localUser): Promise<InternalContentRecord | null> {
    const before = await this.getContent(id);
    if (!before || before.status === "archived") return null;
    const currentSnapshot = contentSnapshot(before);
    const nextSnapshot = contentSnapshot(input);
    if (JSON.stringify(currentSnapshot) === JSON.stringify(nextSnapshot)) return before;
    const now = new Date().toISOString();
    this.transaction(() => {
      this.assertAssociation(input.scope, input.branchId, input.categoryId, before.categoryId);
      this.database.prepare("UPDATE internal_content_records SET scope = ?, branch_id = ?, title = ?, body = ?, category_id = ?, updated_at = ? WHERE id = ? AND status = 'draft'")
        .run(input.scope, input.branchId, input.title, input.body, input.categoryId, now, id);
      this.replaceTags(id, input.tags);
      this.writeContentRevision(id, "updated", nextSnapshot, "", actor);
      this.auditContent(input.scope, input.branchId, "content.updated", changedFields(currentSnapshot as Record<string, unknown>, nextSnapshot as Record<string, unknown>), actor);
    });
    return this.getContent(id);
  }

  async setContentArchived(id: string, archived: boolean, actor: string = localUser): Promise<InternalContentRecord | null> {
    const before = await this.getContent(id);
    if (!before) return null;
    if ((before.status === "archived") === archived) return before;
    const now = new Date().toISOString();
    const action = archived ? "archived" : "restored";
    this.transaction(() => {
      this.database.prepare("UPDATE internal_content_records SET status = ?, archived_at = ?, updated_at = ? WHERE id = ?")
        .run(archived ? "archived" : "draft", archived ? now : null, now, id);
      const afterSnapshot = { ...contentSnapshot(before), status: archived ? "archived" : "draft" };
      this.writeContentRevision(id, action, afterSnapshot, "", actor);
      this.auditContent(before.scope, before.branchId, `content.${action}`, { status: { before: before.status, after: afterSnapshot.status } }, actor);
    });
    return this.getContent(id);
  }

  async listMedia(query: MediaQuery = {}): Promise<readonly ManagedMedia[]> {
    const { where, parameters } = buildMediaFilter(query);
    const rows = this.database.prepare(`${mediaSelect} WHERE ${where} ORDER BY m.updated_at DESC, m.id`).all(...parameters as SQLInputValue[]) as MediaRow[];
    return rows.map((row) => this.mapMedia(row));
  }

  async getMedia(id: string): Promise<ManagedMedia | null> {
    const row = this.database.prepare(`${mediaSelect} WHERE m.id = ?`).get(id) as MediaRow | undefined;
    return row ? this.mapMedia(row) : null;
  }

  getStoredMediaFile(id: string): { readonly storageKey: string } | null {
    const row = this.database.prepare("SELECT storage_key FROM media_assets WHERE id = ?").get(id) as { storage_key: string } | undefined;
    return row ? { storageKey: row.storage_key } : null;
  }

  async createMedia(input: MediaUploadInput, actor: string = localUser): Promise<ManagedMedia> {
    const now = new Date().toISOString();
    this.transaction(() => {
      this.assertAssociation(input.scope, input.branchId, null);
      this.assertMediaSource(input.sourceMediaId, input.scope, input.branchId);
      this.database.prepare(`INSERT INTO media_assets (
        id, storage_key, original_filename, mime_type, size_bytes, width, height, title, description, alt_text,
        scope, branch_id, source_information, ownership_information, provenance, review_status, status_before_archive,
        review_note, reviewer, source_media_id, created_at, updated_at, archived_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', NULL, '', '', ?, ?, ?, NULL)`)
        .run(input.id, input.storageKey, input.originalFilename, input.mimeType, input.sizeBytes, input.width, input.height, input.title, input.description, input.altText,
          input.scope, input.branchId, input.sourceInformation, input.ownershipInformation, input.provenance, input.sourceMediaId, now, now);
      const after = mediaSnapshot(input, "draft");
      this.writeMediaRevision(input.id, "uploaded", after, "", actor);
      this.auditMedia(input.scope, input.branchId, "media.uploaded", { media: { before: null, after } }, actor);
    });
    return (await this.getMedia(input.id))!;
  }

  async updateMedia(id: string, input: MediaMetadataInput, actor: string = localUser): Promise<ManagedMedia | null> {
    const before = await this.getMedia(id);
    if (!before || before.reviewStatus === "archived") return null;
    this.assertMediaSource(input.sourceMediaId, input.scope, input.branchId, id);
    const oldSnapshot = mediaSnapshot(before, before.reviewStatus);
    const newSnapshot = mediaSnapshot(input, before.reviewStatus);
    if (JSON.stringify(oldSnapshot) === JSON.stringify(newSnapshot)) return before;
    const now = new Date().toISOString();
    this.transaction(() => {
      this.assertAssociation(input.scope, input.branchId, null);
      this.assertMediaSource(input.sourceMediaId, input.scope, input.branchId, id);
      this.database.prepare(`UPDATE media_assets SET title = ?, description = ?, alt_text = ?, scope = ?, branch_id = ?,
        source_information = ?, ownership_information = ?, provenance = ?, source_media_id = ?, updated_at = ? WHERE id = ? AND review_status <> 'archived'`)
        .run(input.title, input.description, input.altText, input.scope, input.branchId, input.sourceInformation, input.ownershipInformation, input.provenance, input.sourceMediaId, now, id);
      this.writeMediaRevision(id, "metadata_updated", newSnapshot, "", actor);
      this.auditMedia(input.scope, input.branchId, "media.metadata_updated", changedFields(oldSnapshot as Record<string, unknown>, newSnapshot as Record<string, unknown>), actor);
    });
    return this.getMedia(id);
  }

  async reviewMedia(id: string, input: MediaReviewInput, actor: string = localReviewer): Promise<ManagedMedia | null> {
    const before = await this.getMedia(id);
    if (!before || before.reviewStatus === "archived") return null;
    if (before.reviewStatus === input.status && before.reviewNote === input.note) return before;
    const now = new Date().toISOString();
    const afterSnapshot = { ...mediaSnapshot(before, input.status), reviewNote: input.note, reviewer: actor };
    this.transaction(() => {
      this.database.prepare("UPDATE media_assets SET review_status = ?, review_note = ?, reviewer = ?, updated_at = ? WHERE id = ? AND review_status <> 'archived'")
        .run(input.status, input.note, actor, now, id);
      this.writeMediaRevision(id, "reviewed", afterSnapshot, input.note, actor);
      this.auditMedia(before.scope, before.branchId, "media.reviewed", {
        reviewStatus: { before: before.reviewStatus, after: input.status }, reviewNote: { before: before.reviewNote, after: input.note },
      }, actor);
    });
    return this.getMedia(id);
  }

  async setMediaArchived(id: string, archived: boolean, actor: string = localUser): Promise<ManagedMedia | null> {
    const before = await this.getMedia(id);
    if (!before) return null;
    if ((before.reviewStatus === "archived") === archived) return before;
    const now = new Date().toISOString();
    const restoredStatus = before.reviewStatus === "archived" ? before.statusBeforeArchive ?? "draft" : before.reviewStatus;
    const nextStatus = archived ? "archived" : restoredStatus;
    const action = archived ? "archived" : "restored";
    this.transaction(() => {
      this.database.prepare(`UPDATE media_assets SET status_before_archive = ?, review_status = ?, archived_at = ?, updated_at = ? WHERE id = ?`)
        .run(archived ? before.reviewStatus : null, nextStatus, archived ? now : null, now, id);
      const snapshot = { ...mediaSnapshot(before, nextStatus), archivedAt: archived ? now : null };
      this.writeMediaRevision(id, action, snapshot, before.reviewNote, actor);
      this.auditMedia(before.scope, before.branchId, `media.${action}`, { reviewStatus: { before: before.reviewStatus, after: nextStatus } }, actor);
    });
    return this.getMedia(id);
  }

  private getCategory(id: string, includeArchived = false): ContentCategory | null {
    const row = this.database.prepare(`SELECT * FROM internal_categories WHERE id = ?${includeArchived ? "" : " AND archived_at IS NULL"}`).get(id) as CategoryRow | undefined;
    return row ? mapCategory(row) : null;
  }

  private mapContent(row: ContentRow): InternalContentRecord {
    const tags = this.database.prepare("SELECT tag FROM internal_content_tags WHERE record_id = ? ORDER BY tag COLLATE NOCASE").all(row.id) as Array<{ tag: string }>;
    const revisions = this.database.prepare("SELECT * FROM internal_content_revisions WHERE record_id = ? ORDER BY revision_number DESC").all(row.id) as ContentRevisionRow[];
    return {
      id: row.id, scope: row.scope, branchId: row.branch_id, title: row.title, body: row.body, categoryId: row.category_id,
      categoryName: row.category_name, tags: tags.map(({ tag }) => tag), status: row.status, createdAt: row.created_at,
      updatedAt: row.updated_at, archivedAt: row.archived_at, revisions: revisions.map(mapContentRevision),
    };
  }

  private mapMedia(row: MediaRow): ManagedMedia {
    const revisions = this.database.prepare("SELECT * FROM media_revisions WHERE media_id = ? ORDER BY revision_number DESC").all(row.id) as MediaRevisionRow[];
    return {
      id: row.id, originalFilename: row.original_filename, mimeType: row.mime_type, sizeBytes: row.size_bytes, width: row.width, height: row.height,
      title: row.title, description: row.description, altText: row.alt_text, scope: row.scope, branchId: row.branch_id,
      sourceInformation: row.source_information, ownershipInformation: row.ownership_information, provenance: row.provenance,
      reviewStatus: row.review_status, reviewNote: row.review_note, reviewer: row.reviewer, sourceMediaId: row.source_media_id,
      sourceMediaTitle: row.source_media_title, createdAt: row.created_at, updatedAt: row.updated_at, archivedAt: row.archived_at,
      statusBeforeArchive: row.status_before_archive === "archived" ? null : row.status_before_archive,
      revisions: revisions.map(mapMediaRevision),
    };
  }

  private assertAssociation(scope: "organization" | "branch", branchId: string | null, categoryId: string | null, allowedArchivedCategoryId: string | null = null): void {
    if (scope === "organization" && branchId !== null) throw new ContentMediaReferenceError("Organisation-scoped records cannot reference a branch.");
    if (scope === "branch" && (!branchId || !this.database.prepare("SELECT 1 FROM branches WHERE id = ?").get(branchId))) {
      throw new ContentMediaReferenceError("Choose an existing development branch.");
    }
    if (categoryId !== null && !this.database.prepare("SELECT 1 FROM internal_categories WHERE id = ? AND (archived_at IS NULL OR id = ?)").get(categoryId, allowedArchivedCategoryId)) {
      throw new ContentMediaReferenceError("Choose an active internal category.");
    }
  }

  private assertMediaSource(sourceId: string | null, scope: "organization" | "branch", branchId: string | null, currentId?: string): void {
    if (sourceId === null) return;
    if (sourceId === currentId) throw new ContentMediaReferenceError("A media item cannot be its own source.");
    const source = this.database.prepare("SELECT id, scope, branch_id, source_media_id, review_status FROM media_assets WHERE id = ?").get(sourceId) as Pick<MediaRow, "id" | "scope" | "branch_id" | "source_media_id" | "review_status"> | undefined;
    if (!source || source.review_status === "archived") throw new ContentMediaReferenceError("Choose an existing, non-archived source image.");
    if (source.source_media_id !== null) throw new ContentMediaReferenceError("Derived images must reference an original source image.");
    if (source.scope !== scope || source.branch_id !== branchId) throw new ContentMediaReferenceError("The source image must have the same organisation or branch association.");
  }

  private replaceTags(recordId: string, tags: readonly string[]): void {
    this.database.prepare("DELETE FROM internal_content_tags WHERE record_id = ?").run(recordId);
    const insert = this.database.prepare("INSERT INTO internal_content_tags (record_id, tag) VALUES (?, ?)");
    for (const tag of tags) insert.run(recordId, tag);
  }

  private writeContentRevision(id: string, action: string, snapshot: object, note: string, actor: string = localUser): void {
    const revision = this.database.prepare("SELECT COALESCE(MAX(revision_number), 0) + 1 AS next FROM internal_content_revisions WHERE record_id = ?").get(id) as { next: number };
    this.database.prepare("INSERT INTO internal_content_revisions (record_id, revision_number, action, actor, occurred_at, review_note, snapshot_json) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .run(id, revision.next, action, actor, new Date().toISOString(), note, JSON.stringify(snapshot));
  }

  private writeMediaRevision(id: string, action: string, snapshot: object, note: string, actor: string = localUser): void {
    const revision = this.database.prepare("SELECT COALESCE(MAX(revision_number), 0) + 1 AS next FROM media_revisions WHERE media_id = ?").get(id) as { next: number };
    this.database.prepare("INSERT INTO media_revisions (media_id, revision_number, action, actor, occurred_at, review_note, snapshot_json) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .run(id, revision.next, action, actor, new Date().toISOString(), note, JSON.stringify(snapshot));
  }

  private auditContent(scope: "organization" | "branch", branchId: string | null, action: string, changes: object, actor: string = localUser): void {
    this.audit(scope === "branch" ? "branch" : "organization", branchId ?? organizationId, action, changes, actor);
  }

  private auditMedia(scope: "organization" | "branch", branchId: string | null, action: string, changes: object, actor: string = localUser): void {
    this.audit(scope === "branch" ? "branch" : "organization", branchId ?? organizationId, action, changes, actor);
  }

  private audit(scope: "organization" | "branch", targetId: string, action: string, changes: object, actor: string = localUser): void {
    this.database.prepare("INSERT INTO audit_events (scope, target_id, action, actor, occurred_at, changes_json) VALUES (?, ?, ?, ?, ?, ?)")
      .run(scope, targetId, action, actor, new Date().toISOString(), JSON.stringify(changes));
  }

  private transaction(operation: () => void): void {
    this.database.exec("BEGIN IMMEDIATE;");
    try { operation(); this.database.exec("COMMIT;"); }
    catch (error) { this.database.exec("ROLLBACK;"); throw error; }
  }
}

const contentSelect = `SELECT c.*, k.name AS category_name FROM internal_content_records c LEFT JOIN internal_categories k ON k.id = c.category_id`;
const mediaSelect = `SELECT m.*, s.title AS source_media_title FROM media_assets m LEFT JOIN media_assets s ON s.id = m.source_media_id`;

function buildContentFilter(query: ContentQuery): { where: string; parameters: unknown[] } {
  const conditions = [query.includeArchived ? "1 = 1" : "c.status = 'draft'"];
  const parameters: unknown[] = [];
  if (query.scope) { conditions.push("c.scope = ?"); parameters.push(query.scope); }
  if (query.branchId) { conditions.push("c.branch_id = ?"); parameters.push(query.branchId); }
  if (query.categoryId) { conditions.push("c.category_id = ?"); parameters.push(query.categoryId); }
  if (query.tag) { conditions.push("EXISTS (SELECT 1 FROM internal_content_tags t WHERE t.record_id = c.id AND t.tag = ? COLLATE NOCASE)"); parameters.push(query.tag); }
  if (query.search) {
    const needle = `%${escapeLike(query.search)}%`;
    conditions.push("(c.title LIKE ? ESCAPE '\\' OR c.body LIKE ? ESCAPE '\\' OR EXISTS (SELECT 1 FROM internal_content_tags t WHERE t.record_id = c.id AND t.tag LIKE ? ESCAPE '\\'))");
    parameters.push(needle, needle, needle);
  }
  return { where: conditions.join(" AND "), parameters };
}

function buildMediaFilter(query: MediaQuery): { where: string; parameters: unknown[] } {
  const conditions = [query.includeArchived ? "1 = 1" : "m.review_status <> 'archived'"];
  const parameters: unknown[] = [];
  if (query.scope) { conditions.push("m.scope = ?"); parameters.push(query.scope); }
  if (query.branchId) { conditions.push("m.branch_id = ?"); parameters.push(query.branchId); }
  if (query.provenance) { conditions.push("m.provenance = ?"); parameters.push(query.provenance); }
  if (query.reviewStatus) { conditions.push("m.review_status = ?"); parameters.push(query.reviewStatus); }
  if (query.search) {
    const needle = `%${escapeLike(query.search)}%`;
    conditions.push("(m.title LIKE ? ESCAPE '\\' OR m.description LIKE ? ESCAPE '\\' OR m.alt_text LIKE ? ESCAPE '\\' OR m.original_filename LIKE ? ESCAPE '\\')");
    parameters.push(needle, needle, needle, needle);
  }
  return { where: conditions.join(" AND "), parameters };
}

function escapeLike(value: string): string { return value.replace(/[\\%_]/g, "\\$&"); }
function mapCategory(row: CategoryRow): ContentCategory { return { id: row.id, name: row.name, archived: row.archived_at !== null, createdAt: row.created_at, updatedAt: row.updated_at }; }
function mapContentRevision(row: ContentRevisionRow): ContentRevision {
  return { id: row.id, recordId: row.record_id, revision: row.revision_number, action: row.action, actor: row.actor, occurredAt: row.occurred_at, reviewNote: row.review_note, snapshot: JSON.parse(row.snapshot_json) as Record<string, unknown> };
}
function mapMediaRevision(row: MediaRevisionRow): MediaRevision {
  return { id: row.id, mediaId: row.media_id, revision: row.revision_number, action: row.action, actor: row.actor, occurredAt: row.occurred_at, reviewNote: row.review_note, snapshot: JSON.parse(row.snapshot_json) as Record<string, unknown> };
}
function contentSnapshot(input: InternalContentInput | InternalContentRecord): object {
  return { scope: input.scope, branchId: input.branchId, title: input.title, body: input.body, categoryId: input.categoryId, tags: input.tags };
}
function mediaSnapshot(input: MediaMetadataInput | MediaUploadInput | ManagedMedia, reviewStatus: ManagedMedia["reviewStatus"]): object {
  return {
    title: input.title, description: input.description, altText: input.altText, scope: input.scope, branchId: input.branchId,
    sourceInformation: input.sourceInformation, ownershipInformation: input.ownershipInformation, provenance: input.provenance,
    sourceMediaId: input.sourceMediaId, reviewStatus,
  };
}
function changedFields(before: Record<string, unknown>, after: Record<string, unknown>): Record<string, { before: unknown; after: unknown }> {
  return Object.fromEntries(Object.keys(after).filter((key) => JSON.stringify(before[key]) !== JSON.stringify(after[key])).map((key) => [key, { before: before[key], after: after[key] }]));
}
