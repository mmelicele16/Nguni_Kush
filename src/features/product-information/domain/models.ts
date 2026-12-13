export type ProductInformationStatus = "draft" | "submitted" | "changes_requested" | "internally_accepted" | "rejected" | "archived";
export type ProductInformationAttributeType = "text" | "number" | "boolean" | "options";
export interface ProductInformationCategory { readonly id: string; readonly name: string; readonly description: string; readonly parentId: string | null; readonly archived: boolean; }
export interface ProductInformationAttribute { readonly id: string; readonly name: string; readonly description: string; readonly valueType: ProductInformationAttributeType; readonly required: boolean; readonly options: readonly string[]; readonly archived: boolean; }
export interface ProductInformationMedia { readonly id: string; readonly title: string; readonly provenance: string; readonly reviewStatus: string; readonly sourceMediaId: string | null; readonly sourceTitle: string | null; readonly mimeType: string; readonly position: number; readonly primary: boolean; }
export interface ProductInformationRevision { readonly version: number; readonly action: string; readonly actor: string; readonly occurredAt: string; readonly snapshot: Readonly<Record<string, unknown>>; }
export interface ProductInformationReviewEvent { readonly action: string; readonly fromStatus: string; readonly toStatus: string; readonly reviewerName: string | null; readonly actorName: string | null; readonly note: string; readonly occurredAt: string; }
export interface ProductInformationRecord {
  readonly id: string; readonly internalIdentifier: string; readonly referenceCode: string; readonly displayName: string; readonly description: string;
  readonly categoryId: string | null; readonly categoryName: string | null; readonly tags: readonly string[]; readonly internalNotes: string;
  readonly status: ProductInformationStatus; readonly version: number; readonly assignedReviewerIdentityId: string | null; readonly createdByIdentityId: string | null;
  readonly createdAt: string; readonly updatedAt: string; readonly archivedAt: string | null;
  readonly attributes: Readonly<Record<string, unknown>>; readonly media: readonly ProductInformationMedia[]; readonly branchAssociations: readonly { id: string; displayName: string }[];
  readonly revisions: readonly ProductInformationRevision[]; readonly reviewEvents: readonly ProductInformationReviewEvent[];
}
export interface ProductInformationDataSource {
  list(query: { search: string; categoryId: string; status: string; sort: "updated" | "name" | "identifier"; includeArchived: boolean }): Promise<ProductInformationRecord[]>;
  get(id: string): Promise<ProductInformationRecord | null>;
  listCategories(includeArchived?: boolean): Promise<ProductInformationCategory[]>;
  listAttributes(includeArchived?: boolean): Promise<ProductInformationAttribute[]>;
  listAssignableMedia(): Promise<ProductInformationMedia[]>;
  listBranches(): Promise<Array<{ id: string; displayName: string }>>;
  listReviewers(): Promise<Array<{id:string;displayName:string}>>;
  listBranchRecords(branchId: string): Promise<ProductInformationRecord[]>;
  saveRecord(id:string|null,expectedVersion:number|null,input:ProductInformationInput,actor:string,actorLabel:string):Promise<ProductInformationRecord>;
  saveCategory(input:{id:string|null;name:string;description:string;parentId:string|null},actor:string):Promise<ProductInformationCategory[]>;
  setCategoryArchived(id:string,archived:boolean,actor:string):Promise<ProductInformationCategory[]>;
  saveAttribute(input:{id:string|null;name:string;description:string;valueType:ProductInformationAttributeType;required:boolean;options:string[]},actor:string):Promise<ProductInformationAttribute[]>;
  archiveAttribute(id:string,archived:boolean,actor:string):Promise<void>;
  action(id:string,action:string,version:number,actor:string,actorLabel:string,args:{reviewerId:string|null;note:string;branchIds:string[];mediaIds:string[];primaryMediaId:string|null}):Promise<ProductInformationRecord>;
}
export interface ProductInformationInput { readonly internalIdentifier: string; readonly referenceCode: string; readonly displayName: string; readonly description: string; readonly categoryId: string | null; readonly tags: readonly string[]; readonly internalNotes: string; readonly attributes: Readonly<Record<string, unknown>>; }
export interface ProductInformationResult<T> { readonly value?: T; readonly issues: readonly { field: string; message: string }[]; }
