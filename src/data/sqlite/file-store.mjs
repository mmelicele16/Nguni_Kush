import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { isAbsolute, join, relative, resolve } from "node:path";

/**
 * Byte storage for uploaded and seeded files (media images, compliance evidence,
 * simulated proofs of payment).
 *
 * Two interchangeable backends:
 * - filesystem: files under a local directory. Used for local development.
 * - database:   rows in the `stored_files` table. Used when the application runs
 *               on a host with no persistent disk (for example Vercel) and
 *               whenever a hosted database is configured.
 *
 * Files are always read back only through the authorised application APIs;
 * neither backend exposes them statically.
 */

/** True when files belong in the database instead of on disk. */
export function usesDatabaseFileStorage(env = process.env) {
  return env.NGUNI_KUSH_FILE_STORAGE === "database" || Boolean(env.NGUNI_KUSH_DB_URL?.trim());
}

export class FileExistsError extends Error {
  constructor(key) {
    super("A stored file already exists for this key.");
    this.name = "FileExistsError";
    this.key = key;
  }
}

export class FilesystemFileStore {
  /** @param {string} root */
  constructor(root) {
    this.root = resolve(/* turbopackIgnore: true */ root);
  }

  #path(key) {
    const path = resolve(this.root, key);
    const fromRoot = relative(this.root, path);
    if (!fromRoot || fromRoot.startsWith("..") || isAbsolute(fromRoot)) throw new Error("Stored file path is outside its storage root.");
    return path;
  }

  /** @param {{ onConflict?: "fail" | "ignore" }} [options] */
  async put(key, bytes, { onConflict = "fail" } = {}) {
    await mkdir(this.root, { recursive: true });
    const destination = this.#path(key);
    if (await this.exists(key)) {
      if (onConflict === "ignore") return false;
      throw new FileExistsError(key);
    }
    const temporary = join(/* turbopackIgnore: true */ this.root, `${randomUUID()}.uploading`);
    try {
      await writeFile(temporary, bytes, { flag: "wx", mode: 0o600 });
      await rename(temporary, destination);
    } catch (error) {
      await rm(temporary, { force: true });
      throw error;
    }
    return true;
  }

  async get(key) {
    try {
      return await readFile(this.#path(key));
    } catch (error) {
      if (error?.code === "ENOENT") return null;
      throw error;
    }
  }

  async exists(key) {
    try {
      await stat(this.#path(key));
      return true;
    } catch (error) {
      if (error?.code === "ENOENT") return false;
      throw error;
    }
  }

  async remove(key) {
    await rm(this.#path(key), { force: true });
  }
}

export class DatabaseFileStore {
  /**
   * @param {() => import("./database.mjs").Database} getDatabase
   * @param {string} namespace separates media, evidence and payment proofs
   */
  constructor(getDatabase, namespace) {
    this.getDatabase = getDatabase;
    this.namespace = namespace;
  }

  async put(key, bytes, { onConflict = "fail" } = {}) {
    const database = this.getDatabase();
    const result = await database
      .prepare("INSERT INTO stored_files (namespace, storage_key, content, size_bytes, created_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(namespace, storage_key) DO NOTHING")
      .run(this.namespace, key, bytes, bytes.byteLength, new Date().toISOString());
    if (Number(result.changes) === 1) return true;
    if (onConflict === "ignore") return false;
    throw new FileExistsError(key);
  }

  async get(key) {
    const row = await this.getDatabase().prepare("SELECT content FROM stored_files WHERE namespace = ? AND storage_key = ?").get(this.namespace, key);
    return row ? Buffer.from(row.content) : null;
  }

  async exists(key) {
    return Boolean(await this.getDatabase().prepare("SELECT 1 FROM stored_files WHERE namespace = ? AND storage_key = ?").get(this.namespace, key));
  }

  async remove(key) {
    await this.getDatabase().prepare("DELETE FROM stored_files WHERE namespace = ? AND storage_key = ?").run(this.namespace, key);
  }
}
