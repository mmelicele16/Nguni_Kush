import { resolve } from "node:path";
import type { VerifiedImage } from "@/features/content-media/domain/image-validation";
import { getDevelopmentDatabase } from "@/data/sqlite/sqlite-core.mjs";
import { DatabaseFileStore, FileExistsError, FilesystemFileStore, usesDatabaseFileStorage, type FileStore } from "@/data/sqlite/file-store.mjs";

const safeId = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const safeStoredKey = /^(?:[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}|asset-demo-[a-z0-9]+(?:-[a-z0-9]+)*)\.(jpg|png|webp)$/i;
const extensionByType = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as const;

/**
 * Media image bytes. Stored on disk for local development, or in the
 * `stored_files` table when the application runs with database file storage
 * (any hosted database, or NGUNI_KUSH_FILE_STORAGE=database). Passing a
 * directory always selects the filesystem backend.
 */
export class LocalMediaFileStorage {
  private readonly files: FileStore;

  constructor(root?: string) {
    if (root !== undefined) this.files = new FilesystemFileStore(root);
    else if (usesDatabaseFileStorage()) this.files = new DatabaseFileStore(() => getDevelopmentDatabase(), "media");
    else this.files = new FilesystemFileStore(process.env.NGUNI_KUSH_MEDIA_PATH ?? resolve(process.cwd(), ".local", "media"));
  }

  async store(id: string, image: VerifiedImage, bytes: Uint8Array): Promise<string> {
    if (!safeId.test(id)) throw new Error("Invalid local media identifier.");
    const extension = extensionByType[image.mimeType];
    if (image.extension !== extension) throw new Error("Image type and storage extension do not match.");
    const key = `${id}.${extension}`;
    try {
      await this.files.put(key, bytes);
    } catch (error) {
      if (error instanceof FileExistsError) throw new Error("A local media file already exists for this identifier.");
      throw error;
    }
    return key;
  }

  async read(key: string): Promise<Buffer | null> {
    return await this.files.get(this.safeKey(key));
  }

  async remove(key: string): Promise<void> {
    await this.files.remove(this.safeKey(key));
  }

  private safeKey(key: string): string {
    // Development catalogue illustrations use deterministic, tightly scoped
    // names; user uploads and derivatives continue to use generated UUIDs.
    if (typeof key !== "string" || !safeStoredKey.test(key)) throw new Error("Invalid local media storage key.");
    return key;
  }
}
