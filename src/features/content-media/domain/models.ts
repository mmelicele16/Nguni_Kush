export type ContentScope = "organization" | "branch";
export type ContentStatus = "draft" | "archived";
export type MediaProvenance =
  | "original_photograph"
  | "edited_photograph"
  | "ai_generated_illustration"
  | "client_supplied_concept"
  | "unknown_source";
export type MediaReviewStatus =
  | "draft"
  | "pending_review"
  | "changes_requested"
  | "approved_internal"
  | "rejected"
  | "archived";

export interface ContentCategory {
  readonly id: string;
  readonly name: string;
  readonly archived: boolean;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ContentRevision {
  readonly id: number;
  readonly recordId: string;
  readonly revision: number;
  readonly action: string;
  readonly actor: string;
  readonly occurredAt: string;
  readonly reviewNote: string;
  readonly snapshot: Readonly<Record<string, unknown>>;
}

export interface InternalContentRecord {
  readonly id: string;
  readonly scope: ContentScope;
  readonly branchId: string | null;
  readonly title: string;
  readonly body: string;
  readonly categoryId: string | null;
  readonly categoryName: string | null;
  readonly tags: readonly string[];
  readonly status: ContentStatus;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly archivedAt: string | null;
  readonly revisions: readonly ContentRevision[];
}

export interface InternalContentInput {
  readonly scope: ContentScope;
  readonly branchId: string | null;
  readonly title: string;
  readonly body: string;
  readonly categoryId: string | null;
  readonly tags: readonly string[];
}

export interface ContentQuery {
  readonly search?: string;
  readonly tag?: string;
  readonly scope?: ContentScope;
  readonly branchId?: string;
  readonly categoryId?: string;
  readonly includeArchived?: boolean;
}

export interface CategoryRevisionInput {
  readonly name: string;
}

export interface MediaRevision {
  readonly id: number;
  readonly mediaId: string;
  readonly revision: number;
  readonly action: string;
  readonly actor: string;
  readonly occurredAt: string;
  readonly reviewNote: string;
  readonly snapshot: Readonly<Record<string, unknown>>;
}

export interface ManagedMedia {
  readonly id: string;
  readonly originalFilename: string;
  readonly mimeType: "image/jpeg" | "image/png" | "image/webp";
  readonly sizeBytes: number;
  readonly width: number;
  readonly height: number;
  readonly title: string;
  readonly description: string;
  readonly altText: string;
  readonly scope: ContentScope;
  readonly branchId: string | null;
  readonly sourceInformation: string;
  readonly ownershipInformation: string;
  readonly provenance: MediaProvenance;
  readonly reviewStatus: MediaReviewStatus;
  readonly reviewNote: string;
  readonly reviewer: string;
  readonly sourceMediaId: string | null;
  readonly versionNumber?: number;
  readonly sourceMediaTitle: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly archivedAt: string | null;
  readonly statusBeforeArchive: Exclude<MediaReviewStatus, "archived"> | null;
  readonly revisions: readonly MediaRevision[];
  readonly contentSha256?: string;
  readonly hasTransparency?: boolean;
  readonly transformationMetadata?: Readonly<Record<string, unknown>> | null;
  readonly duplicateCount?: number;
  readonly collectionIds?: readonly string[];
  readonly assignedReviewerIdentityId?:string|null;
  readonly submittedByIdentityId?:string|null;
  readonly reviewEvents?:readonly MediaReviewEvent[];
  readonly usageReferences?:readonly {type:"product-information"|"internal-content";id:string;title:string}[];
}

export interface MediaMetadataInput {
  readonly title: string;
  readonly description: string;
  readonly altText: string;
  readonly scope: ContentScope;
  readonly branchId: string | null;
  readonly sourceInformation: string;
  readonly ownershipInformation: string;
  readonly provenance: MediaProvenance;
  readonly sourceMediaId: string | null;
}

export interface MediaUploadInput extends MediaMetadataInput {
  readonly id: string;
  readonly originalFilename: string;
  readonly mimeType: ManagedMedia["mimeType"];
  readonly sizeBytes: number;
  readonly width: number;
  readonly height: number;
  readonly storageKey: string;
  readonly contentSha256?: string;
  readonly hasTransparency?: boolean;
  readonly transformationMetadata?: Readonly<Record<string, unknown>> | null;
}

export interface MediaReviewInput {
  readonly status: Exclude<MediaReviewStatus, "archived">;
  readonly note: string;
}

export interface MediaQuery {
  readonly search?: string;
  readonly scope?: ContentScope;
  readonly branchId?: string;
  readonly provenance?: MediaProvenance;
  readonly reviewStatus?: MediaReviewStatus;
  readonly includeArchived?: boolean;
  readonly collectionId?: string;
}

export interface MediaCollection {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly archived: boolean;
  readonly assetCount: number;
}
export interface MediaQualitySettings { readonly maxFileBytes:number; readonly maxWidth:number; readonly maxHeight:number; readonly maxPixels:number; readonly requiredMetadata:readonly ("title"|"description"|"altText"|"sourceInformation"|"ownershipInformation")[]; }
export interface MediaReviewEvent { readonly action:string; readonly fromStatus:MediaReviewStatus; readonly toStatus:MediaReviewStatus; readonly reviewerIdentityId:string|null; readonly note:string; readonly actorIdentityId:string|null; readonly occurredAt:string; }

export interface ContentMediaDataSource {
  listCategories(includeArchived?: boolean): Promise<readonly ContentCategory[]>;
  createCategory(input: CategoryRevisionInput, actor?: string): Promise<ContentCategory>;
  updateCategory(id: string, input: CategoryRevisionInput, actor?: string): Promise<ContentCategory | null>;
  setCategoryArchived(id: string, archived: boolean, actor?: string): Promise<ContentCategory | null>;
  listContent(query?: ContentQuery): Promise<readonly InternalContentRecord[]>;
  getContent(id: string): Promise<InternalContentRecord | null>;
  createContent(input: InternalContentInput, actor?: string): Promise<InternalContentRecord>;
  updateContent(id: string, input: InternalContentInput, actor?: string): Promise<InternalContentRecord | null>;
  setContentArchived(id: string, archived: boolean, actor?: string): Promise<InternalContentRecord | null>;
  listMedia(query?: MediaQuery): Promise<readonly ManagedMedia[]>;
  getMedia(id: string): Promise<ManagedMedia | null>;
  createMedia(input: MediaUploadInput, actor?: string): Promise<ManagedMedia>;
  updateMedia(id: string, input: MediaMetadataInput, actor?: string): Promise<ManagedMedia | null>;
  reviewMedia(id: string, input: MediaReviewInput, actor?: string): Promise<ManagedMedia | null>;
  setMediaArchived(id: string, archived: boolean, actor?: string): Promise<ManagedMedia | null>;
  listCollections(includeArchived?: boolean): Promise<readonly MediaCollection[]>;
  saveCollection(input: { readonly id?: string; readonly name: string; readonly description: string }, actor?: string): Promise<MediaCollection>;
  setCollectionArchived(id: string, archived: boolean, actor?: string): Promise<MediaCollection | null>;
  setMediaCollections(mediaId: string, collectionIds: readonly string[], actor?: string): Promise<ManagedMedia | null>;
  getQualitySettings():Promise<MediaQualitySettings>;
  saveQualitySettings(settings:MediaQualitySettings,actor?:string):Promise<MediaQualitySettings>;
  listMediaReviewers():Promise<readonly {id:string;displayName:string}[]>;
  assignMediaReviewer(id:string,reviewerId:string,actorId:string,actorLabel:string):Promise<ManagedMedia|null>;
  submitMediaForReview(id:string,actorId:string,actorLabel:string):Promise<ManagedMedia|null>;
  decideMediaReview(id:string,action:"changes_requested"|"approved_internal"|"rejected",note:string,actorId:string,actorLabel:string):Promise<ManagedMedia|null>;
}
