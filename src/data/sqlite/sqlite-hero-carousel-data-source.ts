import { randomUUID } from "node:crypto";
import type { Database } from "@/data/sqlite/database.mjs";
import type { HeroCarouselDataSource, HeroCarouselDestination, HeroCarouselInput, HeroCarouselSlide, HeroCarouselStatus } from "@/features/hero-carousel/domain/models";
import { getDevelopmentDatabase } from "./sqlite-core.mjs";

export class HeroCarouselReferenceError extends Error {
  constructor(message: string) { super(message); this.name = "HeroCarouselReferenceError"; }
}

type SlideRow = {
  id:string; media_id:string; title:string; description:string; destination:HeroCarouselDestination; position:number; enabled:number;
  status:HeroCarouselStatus; development_fixture:number; status_before_archive:Exclude<HeroCarouselStatus,"archived">|null;
  assigned_reviewer_identity_id:string|null; created_by_identity_id:string|null; submitted_by_identity_id:string|null;
  reviewed_by_identity_id:string|null; published_by_identity_id:string|null; review_note:string; published_at:string|null;
  archived_at:string|null; created_at:string; updated_at:string; image_alt:string; image_title:string; image_review_status:string;
};

const select = `SELECT s.*, m.alt_text AS image_alt, m.title AS image_title, m.review_status AS image_review_status
  FROM hero_carousel_slides s JOIN media_assets m ON m.id=s.media_id`;

export class SqliteHeroCarouselDataSource implements HeroCarouselDataSource {
  constructor(private readonly db: Database = getDevelopmentDatabase()) {}

  async list(options: { includeArchived?: boolean } = {}): Promise<readonly HeroCarouselSlide[]> {
    const rows = await this.db.prepare(`${select} ${options.includeArchived ? "" : "WHERE s.status <> 'archived'"} ORDER BY s.position, s.created_at, s.id`).all() as SlideRow[];
    return rows.map((row) => mapSlide(row, false));
  }

  async listPublic(): Promise<readonly HeroCarouselSlide[]> {
    const rows = await this.db.prepare(`${select} WHERE s.status='approved_internal' AND s.enabled=1 AND s.published_at IS NOT NULL AND s.archived_at IS NULL AND m.scope='organization' AND m.review_status='approved_internal' AND m.archived_at IS NULL ORDER BY s.position, s.id`).all() as SlideRow[];
    return rows.map((row) => mapSlide(row, true));
  }

  async listLocalPreview(): Promise<readonly HeroCarouselSlide[]> {
    const rows = await this.db.prepare(`${select} WHERE s.development_fixture=1 AND s.status<>'archived' ORDER BY s.position,s.id`).all() as SlideRow[];
    const localImages: Readonly<Record<string, string>> = {
      "20000000-0000-4000-8000-000000000001": "/development-fixtures/carousel-story.webp",
      "20000000-0000-4000-8000-000000000002": "/development-fixtures/carousel-places.webp",
      "20000000-0000-4000-8000-000000000003": "/development-fixtures/carousel-principles.webp",
      "20000000-0000-4000-8000-000000000004": "/development-fixtures/carousel-community.webp",
    };
    return rows.map((row) => ({ ...mapSlide(row,false), imageUrl: localImages[row.media_id] ?? `/api/dev/management/hero-carousel/${row.id}/image` }));
  }

  async get(id: string): Promise<HeroCarouselSlide | null> {
    const row = await this.db.prepare(`${select} WHERE s.id=?`).get(id) as SlideRow | undefined;
    return row ? mapSlide(row, false) : null;
  }

  async create(input: HeroCarouselInput, actorId: string): Promise<HeroCarouselSlide> {
    await this.assertImage(input.mediaId);
    const id = randomUUID(); const now = new Date().toISOString();
    await this.transaction(async () => {
            const position = (await this.db.prepare("SELECT COALESCE(MAX(position),-1)+1 AS next FROM hero_carousel_slides WHERE status<>'archived'").get() as { next:number }).next;
            await this.db.prepare("INSERT INTO hero_carousel_slides(id,media_id,title,description,destination,position,created_by_identity_id,created_at,updated_at) VALUES(?,?,?,?,?,?,?, ?,?)")
                      .run(id,input.mediaId,input.title,input.description,input.destination,position,actorId,now,now);
            await this.revision(id,"created",actorId,{after:snapshot(input,position)});
            await this.audit(actorId,"hero_carousel.created",{slideId:id,title:input.title});
          });
    return (await this.get(id))!;
  }

  async update(id: string, input: HeroCarouselInput, actorId: string): Promise<HeroCarouselSlide | null> {
    const before = await this.get(id); if (!before || before.status === "archived") return null;
    if (before.status === "pending_review" || before.publishedAt) throw new HeroCarouselReferenceError("Withdraw the review or unpublish this slide before editing it.");
    await this.assertImage(input.mediaId);
    const now = new Date().toISOString();
    await this.transaction(async () => {
            await this.db.prepare("UPDATE hero_carousel_slides SET media_id=?,title=?,description=?,destination=?,status='draft',enabled=0,submitted_by_identity_id=NULL,reviewed_by_identity_id=NULL,review_note='',updated_at=? WHERE id=?")
                      .run(input.mediaId,input.title,input.description,input.destination,now,id);
            await this.revision(id,"updated",actorId,{before:snapshot(before,before.position),after:snapshot(input,before.position)});
            await this.audit(actorId,"hero_carousel.updated",{slideId:id,title:{before:before.title,after:input.title}});
          });
    return await this.get(id);
  }

  async reorder(ids: readonly string[], actorId: string): Promise<readonly HeroCarouselSlide[]> {
    const current = await this.db.prepare("SELECT id FROM hero_carousel_slides WHERE status<>'archived' ORDER BY position,id").all() as Array<{id:string}>;
    if (ids.length !== current.length || new Set(ids).size !== ids.length || ids.some((id) => !current.some((row) => row.id === id))) throw new HeroCarouselReferenceError("Reorder must contain every active slide exactly once.");
    await this.transaction(async () => {
            const update = this.db.prepare("UPDATE hero_carousel_slides SET position=?,updated_at=? WHERE id=? AND status<>'archived'");
            const now = new Date().toISOString();
            for (const [position, id] of ids.entries()) {
              const beforePosition = current.findIndex((row) => row.id === id);
              await update.run(position,now,id);
              if (beforePosition !== position) await this.revision(id,"reordered",actorId,{position:{before:beforePosition,after:position}});
            }
            await this.audit(actorId,"hero_carousel.reordered",{orderedIds:ids});
          });
    return await this.list();
  }

  async setEnabled(id: string, enabled: boolean, actorId: string): Promise<HeroCarouselSlide | null> {
    const before = await this.get(id); if (!before || before.status === "archived") return null;
    if (enabled && (!before.publishedAt || before.status !== "approved_internal" || before.imageReviewStatus !== "approved_internal")) throw new HeroCarouselReferenceError("Only reviewed, authorized slides can be enabled for public display.");
    if (before.enabled === enabled) return before;
    await this.transaction(async () => {
            await this.db.prepare("UPDATE hero_carousel_slides SET enabled=?,updated_at=? WHERE id=?").run(enabled ? 1:0,new Date().toISOString(),id);
            await this.revision(id,enabled?"enabled":"disabled",actorId,{enabled:{before:before.enabled,after:enabled}});
            await this.audit(actorId,enabled?"hero_carousel.enabled":"hero_carousel.disabled",{slideId:id});
          });
    return await this.get(id);
  }

  async listReviewers() {
    return await this.db.prepare(`SELECT DISTINCT i.id, COALESCE(NULLIF(i.display_name,''),s.display_name,i.username) AS displayName
      FROM local_identities i LEFT JOIN staff_members s ON s.id=i.staff_id
      JOIN identity_role_assignments a ON a.identity_id=i.id
      JOIN role_permissions rp ON rp.role_id=a.role_id
      WHERE i.status='active' AND (s.id IS NULL OR s.status='active') AND rp.permission_id='hero-carousel.review'
      AND a.role_id IN ('head-office-administrator','head-office-reviewer') ORDER BY displayName`).all() as Array<{id:string;displayName:string}>;
  }

  async assignReviewer(id: string, reviewerId: string, actorId: string): Promise<HeroCarouselSlide | null> {
    const before = await this.get(id); if (!before || ["archived","pending_review"].includes(before.status)) return null;
    if (!await this.db.prepare(`SELECT 1 FROM local_identities i JOIN identity_role_assignments a ON a.identity_id=i.id JOIN role_permissions rp ON rp.role_id=a.role_id WHERE i.id=? AND i.status='active' AND rp.permission_id='hero-carousel.review' AND a.role_id IN ('head-office-administrator','head-office-reviewer')`).get(reviewerId)) throw new HeroCarouselReferenceError("Choose an active head-office reviewer.");
    await this.transaction(async () => {
            await this.db.prepare("UPDATE hero_carousel_slides SET assigned_reviewer_identity_id=?,updated_at=? WHERE id=?").run(reviewerId,new Date().toISOString(),id);
            await this.revision(id,"reviewer_assigned",actorId,{reviewerId});
            await this.audit(actorId,"hero_carousel.reviewer_assigned",{slideId:id,reviewerId});
          });
    return await this.get(id);
  }

  async submitForReview(id: string, actorId: string): Promise<HeroCarouselSlide | null> {
    const before = await this.get(id); if (!before || !["draft","changes_requested","rejected"].includes(before.status)) return null;
    if (!before.assignedReviewerIdentityId) throw new HeroCarouselReferenceError("Assign a reviewer before submitting this slide.");
    if (before.assignedReviewerIdentityId === actorId) throw new HeroCarouselReferenceError("The assigned reviewer cannot submit their own slide for review.");
    if (before.imageReviewStatus !== "approved_internal") throw new HeroCarouselReferenceError("The image needs a separate internal media approval before the slide can be reviewed.");
    const now = new Date().toISOString();
    await this.transaction(async () => {
            await this.db.prepare("UPDATE hero_carousel_slides SET status='pending_review',submitted_by_identity_id=?,review_note='',updated_at=? WHERE id=?").run(actorId,now,id);
            await this.reviewEvent(id,actorId,"submitted",before.status,"pending_review","",now);
            await this.revision(id,"submitted_for_review",actorId,{status:{before:before.status,after:"pending_review"}});
            await this.audit(actorId,"hero_carousel.submitted_for_review",{slideId:id});
          });
    return await this.get(id);
  }

  async decideReview(id: string, action: "approved_internal" | "changes_requested" | "rejected", note: string, actorId: string): Promise<HeroCarouselSlide | null> {
    const before = await this.get(id); if (!before || before.status !== "pending_review") return null;
    if (before.assignedReviewerIdentityId !== actorId) throw new HeroCarouselReferenceError("Only the assigned head-office reviewer may decide this submission.");
    if (before.submittedByIdentityId === actorId) throw new HeroCarouselReferenceError("The submitter cannot review their own slide.");
    if (action === "approved_internal" && before.imageReviewStatus !== "approved_internal") throw new HeroCarouselReferenceError("The selected image has not passed internal media review.");
    const now = new Date().toISOString();
    await this.transaction(async () => {
            await this.db.prepare("UPDATE hero_carousel_slides SET status=?,reviewed_by_identity_id=?,review_note=?,enabled=0,updated_at=? WHERE id=? AND status='pending_review'").run(action,actorId,note,now,id);
            await this.reviewEvent(id,actorId,action,before.status,action,note,now);
            await this.revision(id,"reviewed",actorId,{status:{before:before.status,after:action},note});
            await this.audit(actorId,"hero_carousel.reviewed",{slideId:id,status:{before:before.status,after:action}});
          });
    return await this.get(id);
  }

  async publish(id: string, actorId: string): Promise<HeroCarouselSlide | null> {
    const before = await this.get(id); if (!before || before.status !== "approved_internal" || before.publishedAt) return null;
    if (before.reviewedByIdentityId === actorId) throw new HeroCarouselReferenceError("The slide reviewer cannot authorize public display of the same slide.");
    if (before.imageReviewStatus !== "approved_internal") throw new HeroCarouselReferenceError("Only images with separate internal media approval can be displayed.");
    const now = new Date().toISOString();
    await this.transaction(async () => {
            await this.db.prepare("UPDATE hero_carousel_slides SET published_at=?,published_by_identity_id=?,enabled=1,updated_at=? WHERE id=? AND status='approved_internal' AND published_at IS NULL").run(now,actorId,now,id);
            await this.revision(id,"published",actorId,{publishedAt:now,enabled:true});
            await this.audit(actorId,"hero_carousel.published",{slideId:id,destination:before.destination});
          });
    return await this.get(id);
  }

  async unpublish(id: string, actorId: string): Promise<HeroCarouselSlide | null> {
    const before = await this.get(id); if (!before || !before.publishedAt || before.status === "archived") return null;
    await this.transaction(async () => {
            await this.db.prepare("UPDATE hero_carousel_slides SET published_at=NULL,published_by_identity_id=NULL,enabled=0,updated_at=? WHERE id=?").run(new Date().toISOString(),id);
            await this.revision(id,"unpublished",actorId,{publishedAt:{before:before.publishedAt,after:null},enabled:{before:before.enabled,after:false}});
            await this.audit(actorId,"hero_carousel.unpublished",{slideId:id});
          });
    return await this.get(id);
  }

  async setArchived(id: string, archived: boolean, actorId: string): Promise<HeroCarouselSlide | null> {
    const before = await this.get(id); if (!before) return null;
    if (archived === (before.status === "archived")) return before;
    if (archived && (before.status === "pending_review" || before.publishedAt)) throw new HeroCarouselReferenceError("Withdraw the review or unpublish this slide before archiving it.");
    const now = new Date().toISOString();
    await this.transaction(async () => {
            if (archived) await this.db.prepare("UPDATE hero_carousel_slides SET status_before_archive=status,status='archived',archived_at=?,enabled=0,updated_at=? WHERE id=?").run(now,now,id);
            else await this.db.prepare("UPDATE hero_carousel_slides SET status=COALESCE(status_before_archive,'draft'),status_before_archive=NULL,archived_at=NULL,updated_at=? WHERE id=?").run(now,id);
            await this.revision(id,archived?"archived":"restored",actorId,{status:{before:before.status,after:archived?"archived":before.statusBeforeArchive??"draft"}});
            await this.audit(actorId,archived?"hero_carousel.archived":"hero_carousel.restored",{slideId:id});
          });
    return await this.get(id);
  }

  private async assertImage(mediaId: string): Promise<void> {
    const image = await this.db.prepare("SELECT id FROM media_assets WHERE id=? AND scope='organization' AND branch_id IS NULL AND archived_at IS NULL").get(mediaId);
    if (!image) throw new HeroCarouselReferenceError("Choose an active organisation image from the protected media library.");
  }

  private async revision(slideId: string, action: string, actorId: string, details: unknown): Promise<void> {
    const current = await this.db.prepare("SELECT COALESCE(MAX(revision_number),0)+1 AS next FROM hero_carousel_revisions WHERE slide_id=?").get(slideId) as {next:number};
    await this.db.prepare("INSERT INTO hero_carousel_revisions(slide_id,revision_number,action,actor_identity_id,occurred_at,details_json) VALUES(?,?,?,?,?,?)")
            .run(slideId,current.next,action,actorId,new Date().toISOString(),JSON.stringify(details));
  }

  private async reviewEvent(slideId: string, actorId: string, action: string, from: string, to: string, note: string, at: string): Promise<void> {
    await this.db.prepare("INSERT INTO hero_carousel_review_events(slide_id,actor_identity_id,action,from_status,to_status,note,occurred_at) VALUES(?,?,?,?,?,?,?)").run(slideId,actorId,action,from,to,note,at);
  }

  private async audit(actorId: string, action: string, details: unknown): Promise<void> {
    await this.db.prepare("INSERT INTO access_audit_events(actor_identity_id,action,occurred_at,details_json) VALUES(?,?,?,?)").run(actorId,action,new Date().toISOString(),JSON.stringify(details));
  }

  private async transaction(run: () => Promise<void> | void): Promise<void> {
    await this.db.transaction(async () => {
      await run();

      });
  }
}

function snapshot(value: HeroCarouselInput | HeroCarouselSlide, position: number) {
  return { mediaId:value.mediaId,title:value.title,description:value.description,destination:value.destination,position };
}

function mapSlide(row: SlideRow, isPublic: boolean): HeroCarouselSlide {
  return {
    id:row.id,mediaId:row.media_id,imageUrl:isPublic?`/api/public/hero-carousel/${row.id}/image`:`/api/dev/management/hero-carousel/${row.id}/image`,
    imageAlt:row.image_alt,imageTitle:row.image_title,imageReviewStatus:row.image_review_status,title:row.title,description:row.description,
    destination:row.destination,position:row.position,enabled:Boolean(row.enabled),developmentFixture:Boolean(row.development_fixture),status:row.status,statusBeforeArchive:row.status_before_archive,
    assignedReviewerIdentityId:row.assigned_reviewer_identity_id,createdByIdentityId:row.created_by_identity_id,
    submittedByIdentityId:row.submitted_by_identity_id,reviewedByIdentityId:row.reviewed_by_identity_id,publishedByIdentityId:row.published_by_identity_id,
    reviewNote:row.review_note,publishedAt:row.published_at,archivedAt:row.archived_at,createdAt:row.created_at,updatedAt:row.updated_at,
  };
}
