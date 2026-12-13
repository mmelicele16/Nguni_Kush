import { join, resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { getDevelopmentDatabase } from "@/data/sqlite/sqlite-core.mjs";
import { DatabaseFileStore, FilesystemFileStore, usesDatabaseFileStorage, type FileStore } from "@/data/sqlite/file-store.mjs";

/**
 * Compliance evidence bytes: opaque random names, never served statically, only
 * returned through the evidence API after authorization. Stored under the
 * ignored `.local` directory in development, or in the `stored_files` table when
 * the application uses database file storage.
 */
const defaultRoot = join(process.cwd(), ".local", "compliance-evidence");
let testDirectory: string | null = null;

export function setComplianceEvidenceDirectoryForTests(directory: string | null): void {
  if (process.env.VITEST !== "true") throw new Error("TEST_ONLY");
  testDirectory = directory ? resolve(directory) : null;
}

function store(): FileStore {
  if (testDirectory) return new FilesystemFileStore(testDirectory);
  return usesDatabaseFileStorage() ? new DatabaseFileStore(() => getDevelopmentDatabase(), "compliance-evidence") : new FilesystemFileStore(defaultRoot);
}

export function isSafeComplianceKey(key: string): boolean {
  return typeof key === "string" && /^[0-9a-f-]{36}\.(pdf|jpg|png|webp)$/.test(key);
}

export async function storeComplianceEvidence(bytes: Uint8Array, extension: "pdf" | "jpg" | "png" | "webp"): Promise<string> {
  const key = `${randomUUID()}.${extension}`;
  await store().put(key, bytes);
  return key;
}

export async function readComplianceEvidence(key: string): Promise<Buffer> {
  if (!isSafeComplianceKey(key)) throw new Error("INVALID_KEY");
  const bytes = await store().get(key);
  if (!bytes) throw new Error("NOT_FOUND");
  return bytes;
}

export async function removeComplianceEvidence(key: string): Promise<void> {
  if (isSafeComplianceKey(key)) await store().remove(key).catch(() => undefined);
}
