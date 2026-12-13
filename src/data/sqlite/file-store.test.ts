import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { applyMigrations } from "@/data/sqlite/sqlite-core.mjs";
import { openLocalDatabase } from "@/data/sqlite/database.mjs";
import { DatabaseFileStore, FileExistsError, FilesystemFileStore, usesDatabaseFileStorage } from "@/data/sqlite/file-store.mjs";
import { removeDirectory } from "@/test-support/remove-directory";

const bytes = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 255, 128]);

async function databaseStore(namespace = "media") {
  const database = await openLocalDatabase(":memory:");
  await applyMigrations(database);
  return { database, store: new DatabaseFileStore(() => database, namespace) };
}

describe("file storage backends", () => {
  it("stores, reads, detects and removes bytes in the database without altering them", async () => {
    const { store } = await databaseStore();
    expect(await store.exists("a.webp")).toBe(false);
    expect(await store.put("a.webp", bytes)).toBe(true);
    expect(await store.exists("a.webp")).toBe(true);
    expect(await store.get("a.webp")).toEqual(Buffer.from(bytes));
    await store.remove("a.webp");
    expect(await store.get("a.webp")).toBeNull();
  });

  it("refuses to overwrite unless the caller asks to ignore a conflict", async () => {
    const { store } = await databaseStore();
    await store.put("a.webp", bytes);
    await expect(store.put("a.webp", new Uint8Array([9]))).rejects.toBeInstanceOf(FileExistsError);
    expect(await store.put("a.webp", new Uint8Array([9]), { onConflict: "ignore" })).toBe(false);
    expect(await store.get("a.webp")).toEqual(Buffer.from(bytes));
  });

  it("keeps namespaces separate so evidence cannot be read as media", async () => {
    const { database, store } = await databaseStore("compliance-evidence");
    await store.put("same-key.pdf", bytes);
    expect(await new DatabaseFileStore(() => database, "media").get("same-key.pdf")).toBeNull();
    await expect(database.prepare("INSERT INTO stored_files (namespace, storage_key, content, size_bytes, created_at) VALUES ('other', 'abcde', x'00', 1, 'now')").run()).rejects.toThrow();
  });

  it("behaves the same on the filesystem", async () => {
    const directory = mkdtempSync(join(tmpdir(), "nguni-file-store-"));
    try {
      const store = new FilesystemFileStore(directory);
      expect(await store.put("a.webp", bytes)).toBe(true);
      expect(await store.get("a.webp")).toEqual(Buffer.from(bytes));
      await expect(store.put("a.webp", bytes)).rejects.toBeInstanceOf(FileExistsError);
      expect(await store.get("missing.webp")).toBeNull();
      await expect(store.get("../escape.webp")).rejects.toThrow(/outside/);
      await store.remove("a.webp");
      expect(await store.exists("a.webp")).toBe(false);
    } finally {
      removeDirectory(directory);
    }
  });

  it("selects database storage for a hosted database or an explicit setting", () => {
    expect(usesDatabaseFileStorage({})).toBe(false);
    expect(usesDatabaseFileStorage({ NGUNI_KUSH_FILE_STORAGE: "database" })).toBe(true);
    expect(usesDatabaseFileStorage({ NGUNI_KUSH_DB_URL: "libsql://demo.turso.io" })).toBe(true);
    expect(usesDatabaseFileStorage({ NGUNI_KUSH_FILE_STORAGE: "filesystem" })).toBe(false);
  });
});
