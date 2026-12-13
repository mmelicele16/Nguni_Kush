import { createHash, randomUUID } from "node:crypto";
import { ContentMediaReferenceError, SqliteContentMediaDataSource } from "@/data/sqlite/sqlite-content-media-data-source";
import { LocalMediaFileStorage } from "@/data/sqlite/local-media-file-storage";
import { ImageValidationError, inspectImage, MAX_IMAGE_BYTES } from "@/features/content-media/domain/image-validation";
import { validateMediaMetadata } from "@/features/content-media/domain/validation";
import { validateImageTransformationMetadata } from "@/features/content-media/domain/validation";
import type { ContentMediaDataSource, MediaUploadInput } from "@/features/content-media/domain/models";
export { isDevelopmentManagementAvailable } from "@/server/management";

export { ContentMediaReferenceError };
export class MediaUploadRequestError extends Error {
  constructor(message: string, readonly field = "file", readonly status = 400) { super(message); this.name = "MediaUploadRequestError"; }
}

let dataSource: ContentMediaDataSource | undefined;
let sqliteDataSource: SqliteContentMediaDataSource | undefined;
let storage: LocalMediaFileStorage | undefined;

function getSqliteDataSource(): SqliteContentMediaDataSource {
  sqliteDataSource ??= new SqliteContentMediaDataSource();
  return sqliteDataSource;
}

export function getContentMediaDataSource(): ContentMediaDataSource {
  dataSource ??= getSqliteDataSource();
  return dataSource;
}

export function getMediaFileStorage(): LocalMediaFileStorage {
  storage ??= new LocalMediaFileStorage();
  return storage;
}

export async function getDevelopmentMediaFile(id: string) {
  const media = await getContentMediaDataSource().getMedia(id);
  const stored = await getSqliteDataSource().getStoredMediaFile(id);
  const bytes = stored ? await getMediaFileStorage().read(stored.storageKey) : null;
  return { media, bytes };
}

export async function uploadDevelopmentMedia(form: FormData, actor?: string): Promise<Awaited<ReturnType<SqliteContentMediaDataSource["createMedia"]>>> {
  const allowed = new Set(["file", "title", "description", "altText", "scope", "branchId", "sourceInformation", "ownershipInformation", "provenance", "sourceMediaId", "transformationMetadata"]);
  for (const key of new Set(form.keys())) {
    if (!allowed.has(key)) throw new MediaUploadRequestError("This upload field is not accepted.", key);
    if (form.getAll(key).length !== 1) throw new MediaUploadRequestError("Provide each upload field once.", key);
  }

  const fileEntry = form.get("file");
  if (typeof File === "undefined" || !(fileEntry instanceof File)) throw new MediaUploadRequestError("Choose one image file.");
  if (fileEntry.size < 1 || fileEntry.size > MAX_IMAGE_BYTES) throw new MediaUploadRequestError("Image files must be between 1 byte and 10 MiB.");

  const stringValue = (key: string): string => {
    const value = form.get(key);
    if (value === null) throw new MediaUploadRequestError("This field is required.", key);
    if (typeof value !== "string") throw new MediaUploadRequestError("This field must be text.", key);
    return value;
  };
  const scope = stringValue("scope");
  const branchValue = stringValue("branchId");
  const sourceValue = stringValue("sourceMediaId");
  const transformationValue = form.get("transformationMetadata");
  let transformationMetadata: Readonly<Record<string,unknown>> = {};
  if(transformationValue!==null){
    if(typeof transformationValue!=="string"||transformationValue.length>4000)throw new MediaUploadRequestError("Transformation metadata is invalid.","transformationMetadata");
    let parsed:unknown;try{parsed=JSON.parse(transformationValue);}catch{throw new MediaUploadRequestError("Transformation metadata must be valid JSON.","transformationMetadata");}const checked=validateImageTransformationMetadata(parsed);if(!checked.value)throw new MediaUploadRequestError("Transformation metadata is invalid: "+checked.issues.map(i=>i.field).join(", "),"transformationMetadata");transformationMetadata={...checked.value};
  }
  const payload = {
    title: stringValue("title"),
    description: stringValue("description"),
    altText: stringValue("altText"),
    scope,
    branchId: branchValue === "" ? null : branchValue,
    sourceInformation: stringValue("sourceInformation"),
    ownershipInformation: stringValue("ownershipInformation"),
    provenance: stringValue("provenance"),
    sourceMediaId: sourceValue === "" ? null : sourceValue,
  };
  const validation = validateMediaMetadata(payload);
  if (!validation.value) throw new MediaUploadRequestError(validation.issues.map((issue) => `${issue.field}: ${issue.message}`).join(" "), "metadata");

  const bytes = new Uint8Array(await fileEntry.arrayBuffer());
  let image;
  try { image = inspectImage(bytes); }
  catch (error) {
    if (error instanceof ImageValidationError) throw new MediaUploadRequestError(error.message);
    throw error;
  }
  const quality=await getContentMediaDataSource().getQualitySettings();
  if(bytes.byteLength>quality.maxFileBytes||image.width>quality.maxWidth||image.height>quality.maxHeight||image.width*image.height>quality.maxPixels)throw new MediaUploadRequestError("Image exceeds the configured internal technical limits.");
  const outputMetadata=transformationMetadata as {width?:number;height?:number};if((outputMetadata.width!==undefined&&outputMetadata.width!==image.width)||(outputMetadata.height!==undefined&&outputMetadata.height!==image.height))throw new MediaUploadRequestError("The encoded derivative dimensions do not match its transformation metadata.","transformationMetadata");
  if (fileEntry.type && fileEntry.type !== image.mimeType) throw new MediaUploadRequestError("The declared file type does not match the image signature.");

  const id = randomUUID();
  const storageAdapter = getMediaFileStorage();
  const storageKey = await storageAdapter.store(id, image, bytes);
  const input: MediaUploadInput = {
    id,
    ...validation.value,
    originalFilename: safeDisplayFilename(fileEntry.name),
    mimeType: image.mimeType,
    sizeBytes: bytes.byteLength,
    width: image.width,
    height: image.height,
    storageKey,
    contentSha256:createHash("sha256").update(bytes).digest("hex"),
    hasTransparency:image.hasTransparency,
    transformationMetadata,
  };
  try {
    return await getContentMediaDataSource().createMedia(input, actor);
  } catch (error) {
    await storageAdapter.remove(storageKey);
    throw error;
  }
}

export function safeDisplayFilename(input: string): string {
  const leaf = input.split(/[\\/]/).at(-1) ?? "uploaded-image";
  const safe = leaf.normalize("NFKC").replace(/[\u0000-\u001f\u007f]/g, "_").replace(/[^\p{L}\p{N}._ -]/gu, "_").replace(/\.{2,}/g, "_").replace(/^\.+/, "_").trim().slice(0, 160);
  return safe || "uploaded-image";
}
