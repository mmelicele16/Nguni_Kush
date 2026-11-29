import type {
  CategoryRevisionInput,
  ContentScope,
  InternalContentInput,
  MediaMetadataInput,
  MediaProvenance,
  MediaReviewInput,
  MediaReviewStatus,
} from "./models";

export interface ContentMediaValidationIssue {
  readonly field: string;
  readonly message: string;
}

export interface ValidationResult<T> {
  readonly value?: T;
  readonly issues: readonly ContentMediaValidationIssue[];
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const has = (value: Record<string, unknown>, key: string) => Object.hasOwn(value, key);
export const mediaProvenanceValues: readonly MediaProvenance[] = [
  "original_photograph", "edited_photograph", "ai_generated_illustration", "client_supplied_concept", "unknown_source",
];
export const mediaReviewValues: readonly MediaReviewStatus[] = [
  "draft", "pending_review", "changes_requested", "approved_internal", "rejected", "archived",
];

function rejectExtraFields(value: Record<string, unknown>, allowed: readonly string[], issues: ContentMediaValidationIssue[]): void {
  const accepted = new Set(allowed);
  for (const field of Object.keys(value)) {
    if (!accepted.has(field)) issues.push({ field, message: "This field is not accepted." });
  }
}

function readText(
  value: Record<string, unknown>,
  key: string,
  label: string,
  max: number,
  issues: ContentMediaValidationIssue[],
  min = 0,
): string | undefined {
  if (!has(value, key)) {
    issues.push({ field: key, message: `${label} must be included.` });
    return undefined;
  }
  const candidate = value[key];
  if (candidate === null) {
    issues.push({ field: key, message: `${label} cannot be null; use an empty string when unset.` });
    return undefined;
  }
  if (typeof candidate !== "string") {
    issues.push({ field: key, message: `${label} must be text; use an empty string when unset.` });
    return undefined;
  }
  const text = candidate.trim();
  if (text.length < min || text.length > max) {
    issues.push({ field: key, message: `${label} must be between ${min} and ${max} characters.` });
    return undefined;
  }
  return text;
}

function readNullableId(value: Record<string, unknown>, key: string, label: string, issues: ContentMediaValidationIssue[]): string | null | undefined {
  if (!has(value, key)) {
    issues.push({ field: key, message: `${label} must be included; use null when there is no association.` });
    return undefined;
  }
  const candidate = value[key];
  if (candidate === null) return null;
  if (typeof candidate !== "string") {
    issues.push({ field: key, message: `${label} must be an identifier or null.` });
    return undefined;
  }
  const id = candidate.trim();
  if (id.length < 1 || id.length > 80) {
    issues.push({ field: key, message: `${label} must be a non-empty identifier or null.` });
    return undefined;
  }
  return id;
}

function readScope(value: Record<string, unknown>, issues: ContentMediaValidationIssue[]): ContentScope | undefined {
  if (!has(value, "scope")) {
    issues.push({ field: "scope", message: "Association scope must be included." });
    return undefined;
  }
  if (value.scope === null) {
    issues.push({ field: "scope", message: "Association scope cannot be null." });
    return undefined;
  }
  if (value.scope !== "organization" && value.scope !== "branch") {
    issues.push({ field: "scope", message: "Choose organisation or branch scope." });
    return undefined;
  }
  return value.scope;
}

function validateAssociation(value: Record<string, unknown>, scope: ContentScope | undefined, branchId: string | null | undefined, issues: ContentMediaValidationIssue[]): void {
  if (scope === "organization" && branchId !== null) {
    issues.push({ field: "branchId", message: "Organisation-scoped records must use a null branch association." });
  }
  if (scope === "branch" && (branchId === null || branchId === undefined)) {
    issues.push({ field: "branchId", message: "Branch-scoped records require a branch identifier." });
  }
}

export function validateCategoryInput(input: unknown): ValidationResult<CategoryRevisionInput> {
  if (!isRecord(input)) return { issues: [{ field: "form", message: "Submit category details as an object." }] };
  const issues: ContentMediaValidationIssue[] = [];
  rejectExtraFields(input, ["name"], issues);
  const name = readText(input, "name", "Category name", 60, issues, 1);
  if (issues.length || name === undefined) return { issues };
  return { value: { name }, issues };
}

export function validateContentInput(input: unknown): ValidationResult<InternalContentInput> {
  if (!isRecord(input)) return { issues: [{ field: "form", message: "Submit internal content as an object." }] };
  const issues: ContentMediaValidationIssue[] = [];
  rejectExtraFields(input, ["scope", "branchId", "title", "body", "categoryId", "tags"], issues);
  const scope = readScope(input, issues);
  const branchId = readNullableId(input, "branchId", "Branch association", issues);
  const title = readText(input, "title", "Title", 160, issues, 2);
  const body = readText(input, "body", "Body", 30_000, issues);
  const categoryId = readNullableId(input, "categoryId", "Category", issues);
  let tags: string[] | undefined;
  if (!has(input, "tags")) {
    issues.push({ field: "tags", message: "Tags must be included as an array; use an empty array when there are none." });
  } else if (!Array.isArray(input.tags)) {
    issues.push({ field: "tags", message: "Tags must be an array of text values." });
  } else if (input.tags.length > 30) {
    issues.push({ field: "tags", message: "Use no more than 30 tags." });
  } else {
    const parsed: string[] = [];
    input.tags.forEach((tag, index) => {
      if (typeof tag !== "string") {
        issues.push({ field: `tags.${index}`, message: "Each tag must be text." });
        return;
      }
      const normalized = tag.trim();
      if (normalized.length < 1 || normalized.length > 30) {
        issues.push({ field: `tags.${index}`, message: "Each tag must contain 1 to 30 characters." });
      } else if (parsed.some((existing) => existing.toLocaleLowerCase() === normalized.toLocaleLowerCase())) {
        issues.push({ field: `tags.${index}`, message: "Tags must be unique, ignoring letter case." });
      } else parsed.push(normalized);
    });
    tags = parsed;
  }
  validateAssociation(input, scope, branchId, issues);
  if (issues.length || scope === undefined || branchId === undefined || title === undefined || body === undefined || categoryId === undefined || tags === undefined) return { issues };
  return { value: { scope, branchId, title, body, categoryId, tags }, issues };
}

const metadataFields = ["title", "description", "altText", "scope", "branchId", "sourceInformation", "ownershipInformation", "provenance", "sourceMediaId"] as const;

export function validateMediaMetadata(input: unknown): ValidationResult<MediaMetadataInput> {
  if (!isRecord(input)) return { issues: [{ field: "form", message: "Submit media details as an object." }] };
  const issues: ContentMediaValidationIssue[] = [];
  rejectExtraFields(input, metadataFields, issues);
  const title = readText(input, "title", "Title", 160, issues, 2);
  const description = readText(input, "description", "Description", 2_000, issues);
  const altText = readText(input, "altText", "Alternative text", 300, issues);
  const scope = readScope(input, issues);
  const branchId = readNullableId(input, "branchId", "Branch association", issues);
  const sourceInformation = readText(input, "sourceInformation", "Source information", 500, issues);
  const ownershipInformation = readText(input, "ownershipInformation", "Ownership information", 500, issues);
  const sourceMediaId = readNullableId(input, "sourceMediaId", "Source image", issues);
  if (!has(input, "provenance")) issues.push({ field: "provenance", message: "Image provenance must be included." });
  else if (input.provenance === null) issues.push({ field: "provenance", message: "Image provenance cannot be null." });
  else if (typeof input.provenance !== "string" || !mediaProvenanceValues.includes(input.provenance as MediaProvenance)) {
    issues.push({ field: "provenance", message: "Choose a supported image provenance." });
  }
  validateAssociation(input, scope, branchId, issues);
  if (issues.length || title === undefined || description === undefined || altText === undefined || scope === undefined || branchId === undefined || sourceInformation === undefined || ownershipInformation === undefined || sourceMediaId === undefined) return { issues };
  return {
    value: {
      title,
      description,
      altText,
      scope,
      branchId,
      sourceInformation,
      ownershipInformation,
      provenance: input.provenance as MediaProvenance,
      sourceMediaId,
    },
    issues,
  };
}

export function validateMediaReview(input: unknown): ValidationResult<MediaReviewInput> {
  if (!isRecord(input)) return { issues: [{ field: "form", message: "Submit a media review as an object." }] };
  const issues: ContentMediaValidationIssue[] = [];
  rejectExtraFields(input, ["status", "note"], issues);
  if (!has(input, "status")) issues.push({ field: "status", message: "Review status must be included." });
  else if (input.status === null) issues.push({ field: "status", message: "Review status cannot be null." });
  else if (typeof input.status !== "string" || !mediaReviewValues.includes(input.status as MediaReviewStatus) || input.status === "archived") {
    issues.push({ field: "status", message: "Choose an available review status; use archive for archival." });
  }
  const note = readText(input, "note", "Review note", 2_000, issues);
  if (issues.length || note === undefined) return { issues };
  return { value: { status: input.status as Exclude<MediaReviewStatus, "archived">, note }, issues };
}

export function validateArchiveInput(input: unknown): ValidationResult<{ readonly archived: boolean }> {
  if (!isRecord(input)) return { issues: [{ field: "form", message: "Submit an archive action as an object." }] };
  const issues: ContentMediaValidationIssue[] = [];
  rejectExtraFields(input, ["archived"], issues);
  if (!has(input, "archived")) issues.push({ field: "archived", message: "Archive state must be included." });
  else if (typeof input.archived !== "boolean") issues.push({ field: "archived", message: "Archive state must be true or false." });
  if (issues.length) return { issues };
  return { value: { archived: input.archived as boolean }, issues };
}

export interface ImageTransformationMetadata { readonly rotateDegrees:0|90|180|270;readonly flipX:boolean;readonly flipY:boolean;readonly brightness:number;readonly contrast:number;readonly saturation:number;readonly width:number;readonly height:number;readonly aspectPreset:"free"|"1:1"|"4:3"|"3:2"|"16:9";readonly crop:{readonly left:number;readonly top:number;readonly right:number;readonly bottom:number}; }
export function validateImageTransformationMetadata(value:unknown):ValidationResult<ImageTransformationMetadata>{
  if(!isRecord(value))return{issues:[{field:"transformationMetadata",message:"Transformation metadata must be an object."}]};const issues:ContentMediaValidationIssue[]=[];const keys=["rotateDegrees","flipX","flipY","brightness","contrast","saturation","width","height","aspectPreset","crop"];rejectExtraFields(value,keys,issues);for(const key of keys)if(!has(value,key))issues.push({field:key,message:"Transformation field is required."});
  if(![0,90,180,270].includes(value.rotateDegrees as number))issues.push({field:"rotateDegrees",message:"Rotation must be 0, 90, 180, or 270 degrees."});for(const key of ["flipX","flipY"])if(typeof value[key]!=="boolean")issues.push({field:key,message:"Flip state must be boolean."});for(const key of ["brightness","contrast","saturation"])if(typeof value[key]!=="number"||!Number.isFinite(value[key])||Number(value[key])<0||Number(value[key])>200)issues.push({field:key,message:"Adjustment must be between 0 and 200."});for(const key of ["width","height"])if(!Number.isInteger(value[key])||Number(value[key])<1||Number(value[key])>12000)issues.push({field:key,message:"Output dimensions must be between 1 and 12,000 pixels."});if(Number(value.width)*Number(value.height)>40000000)issues.push({field:"dimensions",message:"Output must not exceed 40 megapixels."});if(!["free","1:1","4:3","3:2","16:9"].includes(String(value.aspectPreset)))issues.push({field:"aspectPreset",message:"Choose a supported aspect preset."});
  if(!isRecord(value.crop))issues.push({field:"crop",message:"Crop bounds must be an object."});else{rejectExtraFields(value.crop,["left","top","right","bottom"],issues);for(const key of ["left","top","right","bottom"])if(typeof value.crop[key]!=="number"||!Number.isFinite(value.crop[key])||Number(value.crop[key])<0||Number(value.crop[key])>100)issues.push({field:`crop.${key}`,message:"Crop bounds must be percentages from 0 to 100."});if(Number(value.crop.right)-Number(value.crop.left)<5||Number(value.crop.bottom)-Number(value.crop.top)<5)issues.push({field:"crop",message:"Crop must retain at least five percent of each source dimension."});}
  if(issues.length)return{issues};return{value:{rotateDegrees:value.rotateDegrees as ImageTransformationMetadata["rotateDegrees"],flipX:value.flipX as boolean,flipY:value.flipY as boolean,brightness:value.brightness as number,contrast:value.contrast as number,saturation:value.saturation as number,width:value.width as number,height:value.height as number,aspectPreset:value.aspectPreset as ImageTransformationMetadata["aspectPreset"],crop:value.crop as ImageTransformationMetadata["crop"]},issues};
}
