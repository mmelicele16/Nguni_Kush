export type HeroCarouselDestination = "none" | "branches" | "about" | "contact" | "faq";
export type HeroCarouselStatus = "draft" | "pending_review" | "changes_requested" | "approved_internal" | "rejected" | "archived";

export interface HeroCarouselSlide {
  readonly id: string;
  readonly mediaId: string;
  readonly imageUrl: string;
  readonly imageAlt: string;
  readonly imageTitle: string;
  readonly imageReviewStatus: string;
  readonly title: string;
  readonly description: string;
  readonly destination: HeroCarouselDestination;
  readonly position: number;
  readonly enabled: boolean;
  readonly developmentFixture: boolean;
  readonly status: HeroCarouselStatus;
  readonly statusBeforeArchive: Exclude<HeroCarouselStatus, "archived"> | null;
  readonly assignedReviewerIdentityId: string | null;
  readonly createdByIdentityId: string | null;
  readonly submittedByIdentityId: string | null;
  readonly reviewedByIdentityId: string | null;
  readonly publishedByIdentityId: string | null;
  readonly reviewNote: string;
  readonly publishedAt: string | null;
  readonly archivedAt: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface HeroCarouselInput {
  readonly mediaId: string;
  readonly title: string;
  readonly description: string;
  readonly destination: HeroCarouselDestination;
}

export interface HeroCarouselDataSource {
  list(options?: { readonly includeArchived?: boolean }): Promise<readonly HeroCarouselSlide[]>;
  listPublic(): Promise<readonly HeroCarouselSlide[]>;
  listLocalPreview(): Promise<readonly HeroCarouselSlide[]>;
  get(id: string): Promise<HeroCarouselSlide | null>;
  create(input: HeroCarouselInput, actorId: string): Promise<HeroCarouselSlide>;
  update(id: string, input: HeroCarouselInput, actorId: string): Promise<HeroCarouselSlide | null>;
  reorder(ids: readonly string[], actorId: string): Promise<readonly HeroCarouselSlide[]>;
  setEnabled(id: string, enabled: boolean, actorId: string): Promise<HeroCarouselSlide | null>;
  assignReviewer(id: string, reviewerId: string, actorId: string): Promise<HeroCarouselSlide | null>;
  listReviewers(): Promise<readonly { readonly id: string; readonly displayName: string }[]>;
  submitForReview(id: string, actorId: string): Promise<HeroCarouselSlide | null>;
  decideReview(id: string, action: "approved_internal" | "changes_requested" | "rejected", note: string, actorId: string): Promise<HeroCarouselSlide | null>;
  publish(id: string, actorId: string): Promise<HeroCarouselSlide | null>;
  unpublish(id: string, actorId: string): Promise<HeroCarouselSlide | null>;
  setArchived(id: string, archived: boolean, actorId: string): Promise<HeroCarouselSlide | null>;
}
