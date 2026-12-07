import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { isAbsolute, relative, resolve } from "node:path";
import type { VerifiedImage } from "@/features/content-media/domain/image-validation";

const safeId = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const safeStoredKey = /^(?:[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}|asset-demo-[a-z0-9]+(?:-[a-z0-9]+)*)\.(jpg|png|webp)$/i;
const extensionByType = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as const;

export class LocalMediaFileStorage {
  private readonly root: string;

  constructor(root = process.env.NGUNI_KUSH_MEDIA_PATH ?? resolve(process.cwd(), ".local", "media")) {
    this.root = resolve(/* turbopackIgnore: true */ root);
  }

  store(id: string, image: VerifiedImage, bytes: Uint8Array): string {
    if (!safeId.test(id)) throw new Error("Invalid local media identifier.");
    const extension = extensionByType[image.mimeType];
    if (image.extension !== extension) throw new Error("Image type and storage extension do not match.");

    mkdirSync(this.root, { recursive: true });
    const key = `${id}.${extension}`;
    const destination = this.resolveKey(key);
    if (existsSync(destination)) throw new Error("A local media file already exists for this identifier.");
    const temporary = this.resolveKey(`${id}.uploading`);
    try {
      writeFileSync(temporary, bytes, { flag: "wx", mode: 0o600 });
      renameSync(temporary, destination);
    } catch (error) {
      rmSync(temporary, { force: true });
      throw error;
    }
    return key;
  }

  read(key: string): Buffer | null {
    const path = this.resolveStoredKey(key);
    try {
      return readFileSync(path);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw error;
    }
  }

  remove(key: string): void {
    rmSync(this.resolveStoredKey(key), { force: true });
  }

  private resolveStoredKey(key: string): string {
    // Development catalogue illustrations use deterministic, tightly scoped
    // names; user uploads and derivatives continue to use generated UUIDs.
    if (typeof key !== "string" || !safeStoredKey.test(key)) throw new Error("Invalid local media storage key.");
    return this.resolveKey(key);
  }

  private resolveKey(key: string): string {
    const path = resolve(this.root, key);
    const pathFromRoot = relative(this.root, path);
    if (!pathFromRoot || pathFromRoot.startsWith("..") || isAbsolute(pathFromRoot)) throw new Error("Local media path is outside its storage root.");
    return path;
  }
}
