import type { Database } from "./database.mjs";

export interface FileStore {
  /** Stores the bytes. Resolves true when stored, false when the key existed and onConflict is "ignore". */
  put(key: string, bytes: Uint8Array, options?: { onConflict?: "fail" | "ignore" }): Promise<boolean>;
  get(key: string): Promise<Buffer | null>;
  exists(key: string): Promise<boolean>;
  remove(key: string): Promise<void>;
}

export function usesDatabaseFileStorage(env?: Record<string, string | undefined>): boolean;
export class FileExistsError extends Error { key: string; }
export class FilesystemFileStore implements FileStore {
  constructor(root: string);
  readonly root: string;
  put(key: string, bytes: Uint8Array, options?: { onConflict?: "fail" | "ignore" }): Promise<boolean>;
  get(key: string): Promise<Buffer | null>;
  exists(key: string): Promise<boolean>;
  remove(key: string): Promise<void>;
}
export class DatabaseFileStore implements FileStore {
  constructor(getDatabase: () => Database, namespace: string);
  put(key: string, bytes: Uint8Array, options?: { onConflict?: "fail" | "ignore" }): Promise<boolean>;
  get(key: string): Promise<Buffer | null>;
  exists(key: string): Promise<boolean>;
  remove(key: string): Promise<void>;
}
