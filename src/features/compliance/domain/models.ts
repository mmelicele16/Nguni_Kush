export type ComplianceState = "draft" | "submitted" | "under_review" | "changes_requested" | "internally_accepted" | "rejected" | "withdrawn" | "archived";
export type ComplianceScope = "organization" | "branch";
export interface ComplianceRecordInput {
  scope: ComplianceScope; branchId: string | null; categoryId: string | null; title: string; requirementDescription: string;
  responsibleStaffId: string | null; issuingAuthority: string; referenceIdentifier: string; issueDate: string; expiryDate: string; reviewDate: string; internalNotes: string;
}
export interface ComplianceRecord extends ComplianceRecordInput {
  id: string; state: ComplianceState; createdByIdentityId: string | null; submittedByIdentityId: string | null;
  assignedReviewerIdentityId: string | null; submittedAt: string | null; version: number; createdAt: string; updatedAt: string; archivedAt: string | null;
}
export interface ComplianceCategory { id: string; name: string; archivedAt: string | null; createdAt: string; updatedAt: string; }
export interface ComplianceDataSource {
  get(id:string):Promise<ComplianceRecord|null>; list():Promise<ComplianceRecord[]>; categories():Promise<ComplianceCategory[]>;
  create(input:ComplianceRecordInput,actor:string):Promise<ComplianceRecord>;
  update(id:string,input:ComplianceRecordInput,actor:string,expectedVersion:number):Promise<ComplianceRecord|null>;
  transition(id:string,action:"submit"|"assign"|"under_review"|"changes_requested"|"internally_accepted"|"rejected"|"withdraw"|"archive"|"restore",actor:string,reason:string,reviewerId:string|null,expectedVersion:number):Promise<ComplianceRecord|null>;
  history(id:string):Promise<{revisions:Record<string,unknown>[];reviews:Record<string,unknown>[];audit:Record<string,unknown>[];evidence:Record<string,unknown>[];evidenceEvents:Record<string,unknown>[]}>;
  evidence(id:string):Promise<Record<string,unknown>|undefined>;
  addEvidence(input:{id:string;recordId:string;version:number;filename:string;mediaType:string;bytes:number;storageKey:string;source:string;actor:string;supersedes:string|null}):Promise<void>;
  evidenceEvent(id:string,actor:string,action:"withdrawn"|"review_note",note:string):Promise<void>;
  notifications(identity:string):Promise<Record<string,unknown>[]>; markNotification(id:string,identity:string,all?:boolean):Promise<number>;
}
