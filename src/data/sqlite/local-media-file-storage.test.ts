// @vitest-environment node
import { afterEach, describe, expect, it } from "vitest";
import { existsSync, mkdtempSync, writeFileSync } from "node:fs";
import { removeDirectory } from "@/test-support/remove-directory";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { LocalMediaFileStorage } from "./local-media-file-storage";

const directories: string[] = [];
afterEach(() => { for (const path of directories.splice(0)) removeDirectory(path); });

describe("local media file storage", () => {
  it("stores and reads bytes only under a generated media key, then removes them", async () => {
    const directory = mkdtempSync(join(tmpdir(), "nguni-kush-media-")); directories.push(directory);
    const storage = new LocalMediaFileStorage(directory);
    const bytes = Buffer.from("local test bytes");
    const id = "11111111-1111-4111-8111-111111111111";
    const key = await storage.store(id, { mimeType: "image/png", extension: "png", width: 1, height: 1 }, bytes);
    expect(key).toBe(`${id}.png`);
    expect(await storage.read(key)).toEqual(bytes);
    await storage.remove(key);
    expect(existsSync(join(directory, key))).toBe(false);
  });

  it("keeps derivative bytes available when the local storage adapter is reopened", async () => {
    const directory = mkdtempSync(join(tmpdir(), "nguni-kush-media-reopen-")); directories.push(directory);
    const id = "22222222-2222-4222-8222-222222222222";
    const bytes = Buffer.from("synthetic derivative bytes");
    const key = await new LocalMediaFileStorage(directory).store(id, { mimeType: "image/png", extension: "png", width: 4, height: 3 }, bytes);

    expect(await new LocalMediaFileStorage(directory).read(key)).toEqual(bytes);
  });

  it("reads only explicitly named neutral catalogue fixture assets", async () => {
    const directory = mkdtempSync(join(tmpdir(), "nguni-kush-media-fixture-")); directories.push(directory);
    const bytes = Buffer.from("synthetic catalogue illustration");
    writeFileSync(join(directory, "asset-demo-nk-t-shirt-detail.webp"), bytes);
    expect(await new LocalMediaFileStorage(directory).read("asset-demo-nk-t-shirt-detail.webp")).toEqual(bytes);
    await expect((async () => await new LocalMediaFileStorage(directory).read("asset-demo-../private.webp"))()).rejects.toThrow("Invalid local media storage key");
  });

  it("rejects unsafe IDs and traversal storage keys", async () => {
    const directory = mkdtempSync(join(tmpdir(), "nguni-kush-media-")); directories.push(directory);
    const storage = new LocalMediaFileStorage(directory);
    await expect((async () => await storage.store("../../escape", { mimeType: "image/png", extension: "png", width: 1, height: 1 }, Buffer.from("x")))()).rejects.toThrow("Invalid local media identifier");
    await expect((async () => await storage.read("../../escape.png"))()).rejects.toThrow("Invalid local media storage key");
  });
});
