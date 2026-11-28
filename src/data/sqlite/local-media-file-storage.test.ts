// @vitest-environment node
import { afterEach, describe, expect, it } from "vitest";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { LocalMediaFileStorage } from "./local-media-file-storage";

const directories: string[] = [];
afterEach(() => { for (const path of directories.splice(0)) rmSync(path, { recursive: true, force: true }); });

describe("local media file storage", () => {
  it("stores and reads bytes only under a generated media key, then removes them", () => {
    const directory = mkdtempSync(join(tmpdir(), "nguni-kush-media-")); directories.push(directory);
    const storage = new LocalMediaFileStorage(directory);
    const bytes = Buffer.from("local test bytes");
    const id = "11111111-1111-4111-8111-111111111111";
    const key = storage.store(id, { mimeType: "image/png", extension: "png", width: 1, height: 1 }, bytes);
    expect(key).toBe(`${id}.png`);
    expect(storage.read(key)).toEqual(bytes);
    storage.remove(key);
    expect(existsSync(join(directory, key))).toBe(false);
  });

  it("rejects unsafe IDs and traversal storage keys", () => {
    const directory = mkdtempSync(join(tmpdir(), "nguni-kush-media-")); directories.push(directory);
    const storage = new LocalMediaFileStorage(directory);
    expect(() => storage.store("../../escape", { mimeType: "image/png", extension: "png", width: 1, height: 1 }, Buffer.from("x"))).toThrow("Invalid local media identifier");
    expect(() => storage.read("../../escape.png")).toThrow("Invalid local media storage key");
  });
});
