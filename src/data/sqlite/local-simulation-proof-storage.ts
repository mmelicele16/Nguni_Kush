import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { isAbsolute, join, relative, resolve } from "node:path";
import { randomUUID } from "node:crypto";

/**
 * Synthetic proof-of-payment files for the local EFT simulation. Stored under the
 * ignored `.local` directory with opaque random names; never served statically.
 * Bytes are only returned through the head-office review API after authorization.
 */
const defaultRoot = join(process.cwd(), ".local", "simulation-payment-proofs");
let storageRoot = defaultRoot;

export type SimulationProofExtension = "pdf" | "jpg" | "png" | "webp";

export function setSimulationProofDirectoryForTests(directory: string | null): void {
  if (process.env.VITEST !== "true") throw new Error("TEST_ONLY");
  storageRoot = directory ? resolve(directory) : defaultRoot;
}

export function isSafeSimulationProofKey(key: string): boolean {
  if (!/^[0-9a-f-]{36}\.(pdf|jpg|png|webp)$/.test(key)) return false;
  const pathFromRoot = relative(storageRoot, resolve(storageRoot, key));
  return pathFromRoot.length > 0 && !isAbsolute(pathFromRoot) && pathFromRoot !== ".." && !pathFromRoot.startsWith(`..${process.platform === "win32" ? "\\" : "/"}`);
}

export async function storeSimulationProof(bytes: Uint8Array, extension: SimulationProofExtension): Promise<string> {
  const key = `${randomUUID()}.${extension}`;
  await mkdir(storageRoot, { recursive: true });
  await writeFile(join(/*turbopackIgnore: true*/ storageRoot, key), bytes, { flag: "wx", mode: 0o600 });
  return key;
}

export async function readSimulationProof(key: string): Promise<Buffer> {
  if (!isSafeSimulationProofKey(key)) throw new Error("INVALID_KEY");
  return await readFile(join(/*turbopackIgnore: true*/ storageRoot, key));
}

export async function removeSimulationProof(key: string): Promise<void> {
  if (isSafeSimulationProofKey(key)) await unlink(join(/*turbopackIgnore: true*/ storageRoot, key)).catch(() => undefined);
}
