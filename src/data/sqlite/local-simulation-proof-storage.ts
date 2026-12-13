import { join, resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { getDevelopmentDatabase } from "@/data/sqlite/sqlite-core.mjs";
import { DatabaseFileStore, FilesystemFileStore, usesDatabaseFileStorage, type FileStore } from "@/data/sqlite/file-store.mjs";

/**
 * Synthetic proof-of-payment files for the local EFT simulation. Stored under the
 * ignored `.local` directory (or in the `stored_files` table when the application
 * uses database file storage) with opaque random names; never served statically.
 * Bytes are only returned through the head-office review API after authorization.
 */
const defaultRoot = join(process.cwd(), ".local", "simulation-payment-proofs");
let testDirectory: string | null = null;

export type SimulationProofExtension = "pdf" | "jpg" | "png" | "webp";

export function setSimulationProofDirectoryForTests(directory: string | null): void {
  if (process.env.VITEST !== "true") throw new Error("TEST_ONLY");
  testDirectory = directory ? resolve(directory) : null;
}

function store(): FileStore {
  if (testDirectory) return new FilesystemFileStore(testDirectory);
  return usesDatabaseFileStorage() ? new DatabaseFileStore(() => getDevelopmentDatabase(), "payment-proofs") : new FilesystemFileStore(defaultRoot);
}

export function isSafeSimulationProofKey(key: string): boolean {
  return typeof key === "string" && /^[0-9a-f-]{36}\.(pdf|jpg|png|webp)$/.test(key);
}

export async function storeSimulationProof(bytes: Uint8Array, extension: SimulationProofExtension): Promise<string> {
  const key = `${randomUUID()}.${extension}`;
  await store().put(key, bytes);
  return key;
}

export async function readSimulationProof(key: string): Promise<Buffer> {
  if (!isSafeSimulationProofKey(key)) throw new Error("INVALID_KEY");
  const bytes = await store().get(key);
  if (!bytes) throw new Error("NOT_FOUND");
  return bytes;
}

export async function removeSimulationProof(key: string): Promise<void> {
  if (isSafeSimulationProofKey(key)) await store().remove(key).catch(() => undefined);
}
