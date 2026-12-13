import { randomUUID } from "node:crypto";
import type { Database, SqlValue } from "@/data/sqlite/database.mjs";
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
  MediaCollection,
  MediaQualitySettings,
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
  content_sha256: string | null; has_transparency: number; transformation_json: string;
  assigned_reviewer_identity_id:string|null;submitted_by_identity_id:string|null;
};
type MediaRevisionRow = { id: number; media_id: string; revision_number: number; action: string; actor: string; occurred_at: string; review_note: string; snapshot_json: string };

export class ContentMediaReferenceError extends Error {
  constructor(message: string) { super(message); this.name = "ContentMediaReferenceError"; }
}

export class SqliteContentMediaDataSource implements ContentMediaDataSource {
  constructor(private readonly database: Database = getDevelopmentDatabase()) {}

  async listCategories(includeArchived = false): Promise<readonly ContentCategory[]> {
    const rows = await this.database.prepare(includeArchived
          ? "SELECT * FROM internal_categories ORDER BY name COLLATE NOCASE"
          : "SELECT * FROM internal_categories WHERE archived_at IS NULL ORDER BY name COLLATE NOCASE").all() as CategoryRow[];
    return rows.map(mapCategory);
  }

  async createCategory(input: CategoryRevisionInput, actor: string = localUser): Promise<ContentCategory> {
    const id = randomUUID(); const now = new Date().toISOString();
    await this.transaction(async () => {
            await this.database.prepare("INSERT INTO internal_categories (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)").run(id, input.name, now, now);
            await this.audit("organization", organizationId, "content.category_created", { name: { before: null, after: input.name } }, actor);
          });
    return (await this.getCategory(id))!;
  }

  async updateCategory(id: string, input: CategoryRevisionInput, actor: string = localUser): Promise<ContentCategory | null> {
    const before = await this.getCategory(id, true);
    if (!before) return null;
    if (before.archived) throw new ContentMediaReferenceError("Restore the category before editing it.");
    if (before.name === input.name) return before;
    await this.transaction(async () => {
            await this.database.prepare("UPDATE internal_categories SET name = ?, updated_at = ? WHERE id = ? AND archived_at IS NULL").run(input.name, new Date().toISOString(), id);
            await this.audit("organization", organizationId, "content.category_updated", { name: { before: before.name, after: input.name } }, actor);
          });
    return await this.getCategory(id, true);
  }

  async setCategoryArchived(id: string, archived: boolean, actor: string = localUser): Promise<ContentCategory | null> {
    const before = await this.getCategory(id, true);
    if (!before) return null;
    if (before.archived === archived) return before;
    const now = new Date().toISOString();
    await this.transaction(async () => {
            await this.database.prepare("UPDATE internal_categories SET archived_at = ?, updated_at = ? WHERE id = ?").run(archived ? now : null, now, id);
            await this.audit("organization", organizationId, archived ? "content.category_archived" : "content.category_restored", { name: { before: before.name, after: before.name } }, actor);
          });
    return await this.getCategory(id, true);
  }

  async listContent(query: ContentQuery = {}): Promise<readonly InternalContentRecord[]> {
    const { where, parameters } = buildContentFilter(query);
    const rows = await this.database.prepare(`${contentSelect} WHERE ${where} ORDER BY c.updated_at DESC, c.id`).all(...parameters as SqlValue[]) as ContentRow[];
    return await Promise.all(rows.map(async (row) => await this.mapContent(row)));
  }

  async getContent(id: string): Promise<InternalContentRecord | null> {
    const row = await this.database.prepare(`${contentSelect} WHERE c.id = ?`).get(id) as ContentRow | undefined;
    return row ? await this.mapContent(row) : null;
  }

  async createContent(input: InternalContentInput, actor: string = localUser): Promise<InternalContentRecord> {
    const id = randomUUID(); const now = new Date().toISOString();
    await this.transaction(async () => {
            await this.assertAssociation(input.scope, input.branchId, input.categoryId);
            await this.database.prepare("INSERT INTO internal_content_records (id, scope, branch_id, title, body, category_id, status, created_at, updated_at, archived_at) VALUES (?, ?, ?, ?, ?, ?, 'draft', ?, ?, NULL)")
                      .run(id, input.scope, input.branchId, input.title, input.body, input.categoryId, now, now);
            await this.replaceTags(id, input.tags);
            const after = contentSnapshot(input);
            await this.writeContentRevision(id, "created", after, "", actor);
            await this.auditContent(input.scope, input.branchId, "content.created", { record: { before: null, after } }, actor);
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
    await this.transaction(async () => {
            await this.assertAssociation(input.scope, input.branchId, input.categoryId, before.categoryId);
            await this.database.prepare("UPDATE internal_content_records SET scope = ?, branch_id = ?, title = ?, body = ?, category_id = ?, updated_at = ? WHERE id = ? AND status = 'draft'")
                      .run(input.scope, input.branchId, input.title, input.body, input.categoryId, now, id);
            await this.replaceTags(id, input.tags);
            await this.writeContentRevision(id, "updated", nextSnapshot, "", actor);
            await this.auditContent(input.scope, input.branchId, "content.updated", changedFields(currentSnapshot as Record<string, unknown>, nextSnapshot as Record<string, unknown>), actor);
          });
    return await this.getContent(id);
  }

  async setContentArchived(id: string, archived: boolean, actor: string = localUser): Promise<InternalContentRecord | null> {
    const before = await this.getContent(id);
    if (!before) return null;
    if ((before.status === "archived") === archived) return before;
    const now = new Date().toISOString();
    const action = archived ? "archived" : "restored";
    await this.transaction(async () => {
            await this.database.prepare("UPDATE internal_content_records SET status = ?, archived_at = ?, updated_at = ? WHERE id = ?")
                      .run(archived ? "archived" : "draft", archived ? now : null, now, id);
            const afterSnapshot = { ...contentSnapshot(before), status: archived ? "archived" : "draft" };
            await this.writeContentRevision(id, action, afterSnapshot, "", actor);
            await this.auditContent(before.scope, before.branchId, `content.${action}`, { status: { before: before.status, after: afterSnapshot.status } }, actor);
          });
    return await this.getContent(id);
  }

  async listMedia(query: MediaQuery = {}): Promise<readonly ManagedMedia[]> {
    const { where, parameters } = buildMediaFilter(query);
    const rows = await this.database.prepare(`${mediaSelect} WHERE ${where} ORDER BY m.updated_at DESC, m.id`).all(...parameters as SqlValue[]) as MediaRow[];
    return await Promise.all(rows.map(async (row) => await this.mapMedia(row)));
  }

  async listCollections(includeArchived = false): Promise<readonly MediaCollection[]> {
    const rows = await this.database.prepare(`SELECT c.*,COUNT(i.media_id) asset_count FROM media_collections c LEFT JOIN media_collection_items i ON i.collection_id=c.id${includeArchived ? "" : " WHERE c.archived_at IS NULL"} GROUP BY c.id ORDER BY c.name COLLATE NOCASE`).all() as Array<{id:string;name:string;description:string;archived_at:string|null;asset_count:number}>;
    return rows.map(row => ({id:row.id,name:row.name,description:row.description,archived:row.archived_at!==null,assetCount:Number(row.asset_count)}));
  }

  async saveCollection(input: {id?:string;name:string;description:string}, actor = localUser): Promise<MediaCollection> {
    const now = new Date().toISOString(); const id = input.id ?? randomUUID();
    await this.transaction(async () => {
            if (input.id) await this.database.prepare("UPDATE media_collections SET name=?,description=?,updated_at=? WHERE id=? AND archived_at IS NULL").run(input.name,input.description,now,id);
            else await this.database.prepare("INSERT INTO media_collections(id,name,description,created_by,created_at,updated_at) VALUES(?,?,?,?,?,?)").run(id,input.name,input.description,actor,now,now);
            await this.audit("organization",organizationId,input.id?"media.collection_updated":"media.collection_created",{id,name:input.name},actor);
          });
    const found=(await this.listCollections(true)).find(c=>c.id===id); if(!found) throw new ContentMediaReferenceError("The collection is unavailable or archived."); return found;
  }

  async setCollectionArchived(id:string, archived:boolean, actor=localUser):Promise<MediaCollection|null> {
    const existing=(await this.listCollections(true)).find(c=>c.id===id); if(!existing)return null; if(existing.archived===archived)return existing;
    await this.transaction(async ()=>{await this.database.prepare("UPDATE media_collections SET archived_at=?,updated_at=? WHERE id=?").run(archived?new Date().toISOString():null,new Date().toISOString(),id);await this.audit("organization",organizationId,archived?"media.collection_archived":"media.collection_restored",{id,name:existing.name},actor);});
    return (await this.listCollections(true)).find(c=>c.id===id)??null;
  }

  async setMediaCollections(mediaId:string, collectionIds:readonly string[], actor=localUser):Promise<ManagedMedia|null> {
    const media=await this.getMedia(mediaId); if(!media||media.reviewStatus==="archived")return null;
    const unique=[...new Set(collectionIds)]; if(unique.length!==collectionIds.length||unique.length>50)throw new ContentMediaReferenceError("Choose valid unique collections.");
    const now=new Date().toISOString();
    await this.transaction(async ()=>{for(const id of unique)if(!await this.database.prepare("SELECT 1 FROM media_collections WHERE id=? AND archived_at IS NULL").get(id))throw new ContentMediaReferenceError("Choose an active collection.");await this.database.prepare("DELETE FROM media_collection_items WHERE media_id=?").run(mediaId);for(const id of unique)await this.database.prepare("INSERT INTO media_collection_items(collection_id,media_id,created_at) VALUES(?,?,?)").run(id,mediaId,now);await this.auditMedia(media.scope,media.branchId,"media.collections_updated",{collectionIds:unique},actor);});
    return await this.getMedia(mediaId);
  }

  async getQualitySettings():Promise<MediaQualitySettings>{const row=await this.database.prepare("SELECT * FROM media_quality_settings WHERE id=1").get() as {max_file_bytes:number;max_width:number;max_height:number;max_pixels:number;required_metadata_json:string};return{maxFileBytes:row.max_file_bytes,maxWidth:row.max_width,maxHeight:row.max_height,maxPixels:row.max_pixels,requiredMetadata:JSON.parse(row.required_metadata_json) as MediaQualitySettings["requiredMetadata"]};}
  async saveQualitySettings(settings:MediaQualitySettings,actor=localUser):Promise<MediaQualitySettings>{const now=new Date().toISOString();await this.transaction(async ()=>{await this.database.prepare("UPDATE media_quality_settings SET max_file_bytes=?,max_width=?,max_height=?,max_pixels=?,required_metadata_json=?,updated_at=? WHERE id=1").run(settings.maxFileBytes,settings.maxWidth,settings.maxHeight,settings.maxPixels,JSON.stringify(settings.requiredMetadata),now);await this.audit("organization",organizationId,"media.quality_settings_updated",settings,actor);});return await this.getQualitySettings();}

  async listMediaReviewers(){return await this.database.prepare("SELECT DISTINCT i.id,COALESCE(s.display_name,i.username) displayName FROM local_identities i LEFT JOIN staff_members s ON s.id=i.staff_id JOIN identity_role_assignments a ON a.identity_id=i.id JOIN role_permissions rp ON rp.role_id=a.role_id WHERE i.status='active' AND rp.permission_id='media.review' ORDER BY displayName").all() as Array<{id:string;displayName:string}>;}
  async assignMediaReviewer(id:string,reviewerId:string,actorId:string,actorLabel:string){const item=await this.getMedia(id);if(!item||item.reviewStatus==="archived")return null;const reviewer=await this.database.prepare("SELECT 1 FROM local_identities i JOIN identity_role_assignments a ON a.identity_id=i.id JOIN role_permissions rp ON rp.role_id=a.role_id WHERE i.id=? AND i.status='active' AND rp.permission_id='media.review'").get(reviewerId);if(!reviewer)throw new ContentMediaReferenceError("Choose an active identity with internal media review permission.");const now=new Date().toISOString();await this.transaction(async ()=>{await this.database.prepare("UPDATE media_assets SET assigned_reviewer_identity_id=?,updated_at=? WHERE id=?").run(reviewerId,now,id);await this.database.prepare("INSERT INTO media_review_events(media_id,actor_identity_id,action,from_status,to_status,reviewer_identity_id,note,occurred_at) VALUES(?,?,'assigned',?,?,?,'',?)").run(id,actorId,item.reviewStatus,item.reviewStatus,reviewerId,now);await this.writeMediaRevision(id,"reviewer_assigned",mediaSnapshot(item,item.reviewStatus),"",actorLabel);await this.auditMedia(item.scope,item.branchId,"media.reviewer_assigned",{reviewerIdentityId:reviewerId},actorLabel);});return await this.getMedia(id);}
  async submitMediaForReview(id:string,actorId:string,actorLabel:string){const item=await this.getMedia(id);if(!item||item.reviewStatus==="archived")return null;const reviewerId=item.assignedReviewerIdentityId;if(!reviewerId)throw new ContentMediaReferenceError("Assign an internal reviewer before submitting this asset.");if(!["draft","changes_requested","rejected"].includes(item.reviewStatus))throw new ContentMediaReferenceError("Only draft, changes-requested, or rejected assets can be submitted.");const now=new Date().toISOString();await this.transaction(async ()=>{await this.database.prepare("UPDATE media_assets SET review_status='pending_review',submitted_by_identity_id=?,review_note='',updated_at=? WHERE id=?").run(actorId,now,id);await this.database.prepare("INSERT INTO media_review_events(media_id,actor_identity_id,action,from_status,to_status,reviewer_identity_id,note,occurred_at) VALUES(?,?,'submitted',?,'pending_review',?,'',?)").run(id,actorId,item.reviewStatus,reviewerId,now);await this.writeMediaRevision(id,"submitted_for_review",mediaSnapshot(item,"pending_review"),"",actorLabel);await this.auditMedia(item.scope,item.branchId,"media.submitted_for_review",{reviewStatus:{before:item.reviewStatus,after:"pending_review"},reviewerId},actorLabel);});return await this.getMedia(id);}
  async decideMediaReview(id:string,action:"changes_requested"|"approved_internal"|"rejected",note:string,actorId:string,actorLabel:string){const item=await this.getMedia(id);if(!item||item.reviewStatus!=="pending_review")return null;if(item.assignedReviewerIdentityId!==actorId)throw new ContentMediaReferenceError("Only the assigned reviewer may decide this submission.");if(item.submittedByIdentityId===actorId)throw new ContentMediaReferenceError("The submitter cannot review their own asset.");const now=new Date().toISOString();await this.transaction(async ()=>{await this.database.prepare("UPDATE media_assets SET review_status=?,review_note=?,reviewer=?,updated_at=? WHERE id=? AND review_status='pending_review'").run(action,note,actorLabel,now,id);await this.database.prepare("INSERT INTO media_review_events(media_id,actor_identity_id,action,from_status,to_status,reviewer_identity_id,note,occurred_at) VALUES(?,?,?,?,?,?,?,?)").run(id,actorId,action,item.reviewStatus,action,actorId,note,now);await this.writeMediaRevision(id,"reviewed",mediaSnapshot(item,action),note,actorLabel);await this.auditMedia(item.scope,item.branchId,"media.reviewed",{reviewStatus:{before:item.reviewStatus,after:action},reviewNote:{before:item.reviewNote,after:note}},actorLabel);});return await this.getMedia(id);}

  async getMedia(id: string): Promise<ManagedMedia | null> {
    const row = await this.database.prepare(`${mediaSelect} WHERE m.id = ?`).get(id) as MediaRow | undefined;
    return row ? await this.mapMedia(row) : null;
  }

  async getStoredMediaFile(id: string): Promise<{ readonly storageKey: string } | null> {
    const row = await this.database.prepare("SELECT storage_key FROM media_assets WHERE id = ?").get(id) as { storage_key: string } | undefined;
    return row ? { storageKey: row.storage_key } : null;
  }

  async createMedia(input: MediaUploadInput, actor: string = localUser): Promise<ManagedMedia> {
    const now = new Date().toISOString();
    await this.transaction(async () => {
            await this.assertAssociation(input.scope, input.branchId, null);
            await this.assertMediaSource(input.sourceMediaId, input.scope, input.branchId);
            await this.database.prepare(`INSERT INTO media_assets (
        id, storage_key, original_filename, mime_type, size_bytes, width, height, title, description, alt_text,
        scope, branch_id, source_information, ownership_information, provenance, review_status, status_before_archive,
        review_note, reviewer, source_media_id, created_at, updated_at, archived_at, content_sha256, has_transparency, transformation_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', NULL, '', '', ?, ?, ?, NULL, ?, ?, ?)`)
                      .run(input.id, input.storageKey, input.originalFilename, input.mimeType, input.sizeBytes, input.width, input.height, input.title, input.description, input.altText,
                        input.scope, input.branchId, input.sourceInformation, input.ownershipInformation, input.provenance, input.sourceMediaId, now, now, input.contentSha256??null, input.hasTransparency?1:0, JSON.stringify(input.transformationMetadata??{}));
            const after = { ...mediaSnapshot(input, "draft"), contentSha256:input.contentSha256??null, hasTransparency:input.hasTransparency??false, transformationMetadata:input.transformationMetadata??{} };
            await this.writeMediaRevision(input.id, "uploaded", after, "", actor);
            await this.auditMedia(input.scope, input.branchId, "media.uploaded", { media: { before: null, after } }, actor);
          });
    return (await this.getMedia(input.id))!;
  }

  async updateMedia(id: string, input: MediaMetadataInput, actor: string = localUser): Promise<ManagedMedia | null> {
    const before = await this.getMedia(id);
    if (!before || before.reviewStatus === "archived") return null;
    await this.assertMediaSource(input.sourceMediaId, input.scope, input.branchId, id);
    const oldSnapshot = mediaSnapshot(before, before.reviewStatus);
    const newSnapshot = mediaSnapshot(input, before.reviewStatus);
    if (JSON.stringify(oldSnapshot) === JSON.stringify(newSnapshot)) return before;
    const now = new Date().toISOString();
    await this.transaction(async () => {
            await this.assertAssociation(input.scope, input.branchId, null);
            await this.assertMediaSource(input.sourceMediaId, input.scope, input.branchId, id);
            await this.database.prepare(`UPDATE media_assets SET title = ?, description = ?, alt_text = ?, scope = ?, branch_id = ?,
        source_information = ?, ownership_information = ?, provenance = ?, source_media_id = ?, updated_at = ? WHERE id = ? AND review_status <> 'archived'`)
                      .run(input.title, input.description, input.altText, input.scope, input.branchId, input.sourceInformation, input.ownershipInformation, input.provenance, input.sourceMediaId, now, id);
            await this.writeMediaRevision(id, "metadata_updated", newSnapshot, "", actor);
            await this.auditMedia(input.scope, input.branchId, "media.metadata_updated", changedFields(oldSnapshot as Record<string, unknown>, newSnapshot as Record<string, unknown>), actor);
          });
    return await this.getMedia(id);
  }

  async reviewMedia(id: string, input: MediaReviewInput, actor: string = localReviewer): Promise<ManagedMedia | null> {
    const before = await this.getMedia(id);
    if (!before || before.reviewStatus === "archived") return null;
    if (before.reviewStatus === input.status && before.reviewNote === input.note) return before;
    const now = new Date().toISOString();
    const afterSnapshot = { ...mediaSnapshot(before, input.status), reviewNote: input.note, reviewer: actor };
    await this.transaction(async () => {
            await this.database.prepare("UPDATE media_assets SET review_status = ?, review_note = ?, reviewer = ?, updated_at = ? WHERE id = ? AND review_status <> 'archived'")
                      .run(input.status, input.note, actor, now, id);
            await this.writeMediaRevision(id, "reviewed", afterSnapshot, input.note, actor);
            await this.auditMedia(before.scope, before.branchId, "media.reviewed", {
                      reviewStatus: { before: before.reviewStatus, after: input.status }, reviewNote: { before: before.reviewNote, after: input.note },
                    }, actor);
          });
    return await this.getMedia(id);
  }

  async setMediaArchived(id: string, archived: boolean, actor: string = localUser): Promise<ManagedMedia | null> {
    const before = await this.getMedia(id);
    if (!before) return null;
    if ((before.reviewStatus === "archived") === archived) return before;
    const now = new Date().toISOString();
    const restoredStatus = before.reviewStatus === "archived" ? before.statusBeforeArchive ?? "draft" : before.reviewStatus;
    const nextStatus = archived ? "archived" : restoredStatus;
    const action = archived ? "archived" : "restored";
    await this.transaction(async () => {
            await this.database.prepare(`UPDATE media_assets SET status_before_archive = ?, review_status = ?, archived_at = ?, updated_at = ? WHERE id = ?`)
                      .run(archived ? before.reviewStatus : null, nextStatus, archived ? now : null, now, id);
            const snapshot = { ...mediaSnapshot(before, nextStatus), archivedAt: archived ? now : null };
            await this.writeMediaRevision(id, action, snapshot, before.reviewNote, actor);
            await this.auditMedia(before.scope, before.branchId, `media.${action}`, { reviewStatus: { before: before.reviewStatus, after: nextStatus } }, actor);
          });
    return await this.getMedia(id);
  }

  private async getCategory(id: string, includeArchived = false): Promise<ContentCategory | null> {
    const row = await this.database.prepare(`SELECT * FROM internal_categories WHERE id = ?${includeArchived ? "" : " AND archived_at IS NULL"}`).get(id) as CategoryRow | undefined;
    return row ? mapCategory(row) : null;
  }

  private async mapContent(row: ContentRow): Promise<InternalContentRecord> {
    const tags = await this.database.prepare("SELECT tag FROM internal_content_tags WHERE record_id = ? ORDER BY tag COLLATE NOCASE").all(row.id) as Array<{ tag: string }>;
    const revisions = await this.database.prepare("SELECT * FROM internal_content_revisions WHERE record_id = ? ORDER BY revision_number DESC").all(row.id) as ContentRevisionRow[];
    return {
      id: row.id, scope: row.scope, branchId: row.branch_id, title: row.title, body: row.body, categoryId: row.category_id,
      categoryName: row.category_name, tags: tags.map(({ tag }) => tag), status: row.status, createdAt: row.created_at,
      updatedAt: row.updated_at, archivedAt: row.archived_at, revisions: revisions.map(mapContentRevision),
    };
  }

  private async mapMedia(row: MediaRow): Promise<ManagedMedia> {
    const revisions = await this.database.prepare("SELECT * FROM media_revisions WHERE media_id = ? ORDER BY revision_number DESC").all(row.id) as MediaRevisionRow[];
    return {
      id: row.id, originalFilename: row.original_filename, mimeType: row.mime_type, sizeBytes: row.size_bytes, width: row.width, height: row.height,
      title: row.title, description: row.description, altText: row.alt_text, scope: row.scope, branchId: row.branch_id,
      sourceInformation: row.source_information, ownershipInformation: row.ownership_information, provenance: row.provenance,
      reviewStatus: row.review_status, reviewNote: row.review_note, reviewer: row.reviewer, sourceMediaId: row.source_media_id,
      versionNumber: row.source_media_id ? 1 + Number((await this.database.prepare("SELECT COUNT(*) AS n FROM media_assets WHERE source_media_id=? AND (created_at<? OR (created_at=? AND id<=?))").get(row.source_media_id,row.created_at,row.created_at,row.id) as {n:number}).n) : 1,
      sourceMediaTitle: row.source_media_title, createdAt: row.created_at, updatedAt: row.updated_at, archivedAt: row.archived_at,
      statusBeforeArchive: row.status_before_archive === "archived" ? null : row.status_before_archive,
      revisions: revisions.map(mapMediaRevision),
      contentSha256: row.content_sha256 ?? undefined,
      hasTransparency: Boolean(row.has_transparency),
      transformationMetadata: JSON.parse(row.transformation_json || "{}") as Record<string, unknown>,
      duplicateCount: row.content_sha256 ? Number((await this.database.prepare("SELECT COUNT(*) AS n FROM media_assets WHERE content_sha256=?").get(row.content_sha256) as {n:number}).n) : 1,
      collectionIds: (await this.database.prepare("SELECT collection_id FROM media_collection_items WHERE media_id=? ORDER BY collection_id").all(row.id) as Array<{collection_id:string}>).map(item=>item.collection_id),
      assignedReviewerIdentityId:row.assigned_reviewer_identity_id,
      submittedByIdentityId:row.submitted_by_identity_id,
      reviewEvents:(await this.database.prepare("SELECT action,from_status,to_status,reviewer_identity_id,note,actor_identity_id,occurred_at FROM media_review_events WHERE media_id=? ORDER BY id").all(row.id) as Array<{action:string;from_status:string;to_status:string;reviewer_identity_id:string|null;note:string;actor_identity_id:string|null;occurred_at:string}>).map(event=>({action:event.action,fromStatus:event.from_status as ManagedMedia["reviewStatus"],toStatus:event.to_status as ManagedMedia["reviewStatus"],reviewerIdentityId:event.reviewer_identity_id,note:event.note,actorIdentityId:event.actor_identity_id,occurredAt:event.occurred_at})),
      usageReferences:(await this.database.prepare("SELECT p.id,p.display_name title FROM product_information_media pm JOIN product_information_records p ON p.id=pm.record_id WHERE pm.media_id=? AND p.status<>'archived'").all(row.id) as Array<{id:string;title:string}>).map(ref=>({type:"product-information" as const,...ref})),
    };
  }

  private async assertAssociation(scope: "organization" | "branch", branchId: string | null, categoryId: string | null, allowedArchivedCategoryId: string | null = null): Promise<void> {
    if (scope === "organization" && branchId !== null) throw new ContentMediaReferenceError("Organisation-scoped records cannot reference a branch.");
    if (scope === "branch" && (!branchId || !await this.database.prepare("SELECT 1 FROM branches WHERE id = ?").get(branchId))) {
      throw new ContentMediaReferenceError("Choose an existing development branch.");
    }
    if (categoryId !== null && !await this.database.prepare("SELECT 1 FROM internal_categories WHERE id = ? AND (archived_at IS NULL OR id = ?)").get(categoryId, allowedArchivedCategoryId)) {
      throw new ContentMediaReferenceError("Choose an active internal category.");
    }
  }

  private async assertMediaSource(sourceId: string | null, scope: "organization" | "branch", branchId: string | null, currentId?: string): Promise<void> {
    if (sourceId === null) return;
    if (sourceId === currentId) throw new ContentMediaReferenceError("A media item cannot be its own source.");
    const source = await this.database.prepare("SELECT id, scope, branch_id, source_media_id, review_status FROM media_assets WHERE id = ?").get(sourceId) as Pick<MediaRow, "id" | "scope" | "branch_id" | "source_media_id" | "review_status"> | undefined;
    if (!source || source.review_status === "archived") throw new ContentMediaReferenceError("Choose an existing, non-archived source image.");
    if (source.source_media_id !== null) throw new ContentMediaReferenceError("Derived images must reference an original source image.");
    if (source.scope !== scope || source.branch_id !== branchId) throw new ContentMediaReferenceError("The source image must have the same organisation or branch association.");
  }

  private async replaceTags(recordId: string, tags: readonly string[]): Promise<void> {
    await this.database.prepare("DELETE FROM internal_content_tags WHERE record_id = ?").run(recordId);
    const insert = this.database.prepare("INSERT INTO internal_content_tags (record_id, tag) VALUES (?, ?)");
    for (const tag of tags) await insert.run(recordId, tag);
  }

  private async writeContentRevision(id: string, action: string, snapshot: object, note: string, actor: string = localUser): Promise<void> {
    const revision = await this.database.prepare("SELECT COALESCE(MAX(revision_number), 0) + 1 AS next FROM internal_content_revisions WHERE record_id = ?").get(id) as { next: number };
    await this.database.prepare("INSERT INTO internal_content_revisions (record_id, revision_number, action, actor, occurred_at, review_note, snapshot_json) VALUES (?, ?, ?, ?, ?, ?, ?)")
            .run(id, revision.next, action, actor, new Date().toISOString(), note, JSON.stringify(snapshot));
  }

  private async writeMediaRevision(id: string, action: string, snapshot: object, note: string, actor: string = localUser): Promise<void> {
    const revision = await this.database.prepare("SELECT COALESCE(MAX(revision_number), 0) + 1 AS next FROM media_revisions WHERE media_id = ?").get(id) as { next: number };
    await this.database.prepare("INSERT INTO media_revisions (media_id, revision_number, action, actor, occurred_at, review_note, snapshot_json) VALUES (?, ?, ?, ?, ?, ?, ?)")
            .run(id, revision.next, action, actor, new Date().toISOString(), note, JSON.stringify(snapshot));
  }

  private async auditContent(scope: "organization" | "branch", branchId: string | null, action: string, changes: object, actor: string = localUser): Promise<void> {
    await this.audit(scope === "branch" ? "branch" : "organization", branchId ?? organizationId, action, changes, actor);
  }

  private async auditMedia(scope: "organization" | "branch", branchId: string | null, action: string, changes: object, actor: string = localUser): Promise<void> {
    await this.audit(scope === "branch" ? "branch" : "organization", branchId ?? organizationId, action, changes, actor);
  }

  private async audit(scope: "organization" | "branch", targetId: string, action: string, changes: object, actor: string = localUser): Promise<void> {
    await this.database.prepare("INSERT INTO audit_events (scope, target_id, action, actor, occurred_at, changes_json) VALUES (?, ?, ?, ?, ?, ?)")
            .run(scope, targetId, action, actor, new Date().toISOString(), JSON.stringify(changes));
  }

  private async transaction(operation: () => Promise<void> | void): Promise<void> {
    await this.database.transaction(async () => {
      await operation();

      });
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
  if (query.collectionId) { conditions.push("EXISTS (SELECT 1 FROM media_collection_items ci WHERE ci.media_id=m.id AND ci.collection_id=?)"); parameters.push(query.collectionId); }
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
