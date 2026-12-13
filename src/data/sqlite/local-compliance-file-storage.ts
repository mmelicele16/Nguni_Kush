import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { isAbsolute, join, relative, resolve } from "node:path";
import { randomUUID } from "node:crypto";

const defaultRoot = join(process.cwd(), ".local", "compliance-evidence");
let storageRoot = defaultRoot;

export function setComplianceEvidenceDirectoryForTests(directory: string | null): void {
  if (process.env.VITEST !== "true") throw new Error("TEST_ONLY");
  storageRoot = directory ? resolve(directory) : defaultRoot;
}

export function isSafeComplianceKey(key: string): boolean {
  if (!/^[0-9a-f-]{36}\.(pdf|jpg|png|webp)$/.test(key)) return false;
  const pathFromRoot = relative(storageRoot, resolve(storageRoot, key));
  return pathFromRoot.length > 0 && !isAbsolute(pathFromRoot) && pathFromRoot !== ".." && !pathFromRoot.startsWith(`..${process.platform === "win32" ? "\\" : "/"}`);
}

export async function storeComplianceEvidence(bytes: Uint8Array, extension: "pdf" | "jpg" | "png" | "webp"): Promise<string> {
  const key = `${randomUUID()}.${extension}`;
  await mkdir(storageRoot, { recursive: true });
  await writeFile(join(/*turbopackIgnore: true*/ storageRoot, key), bytes, { flag: "wx", mode: 0o600 });
  return key;
}

export async function readComplianceEvidence(key: string): Promise<Buffer> {
  if (!isSafeComplianceKey(key)) throw new Error("INVALID_KEY");
  return await readFile(join(/*turbopackIgnore: true*/ storageRoot, key));
}

export async function removeComplianceEvidence(key: string): Promise<void> {
  if (isSafeComplianceKey(key)) await unlink(join(/*turbopackIgnore: true*/ storageRoot, key)).catch(() => undefined);
}
