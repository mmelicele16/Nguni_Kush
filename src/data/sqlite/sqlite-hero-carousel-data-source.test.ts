// @vitest-environment node

import { afterEach, describe, expect, it } from "vitest";
import { openLocalDatabase, type Database } from "@/data/sqlite/database.mjs";
import { mkdtempSync } from "node:fs";
import { removeDirectory } from "@/test-support/remove-directory";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { applyMigrations, seedDevelopmentDatabase, seedHeroCarouselFixtures } from "./sqlite-core.mjs";
import { SqliteHeroCarouselDataSource } from "./sqlite-hero-carousel-data-source";

const openDatabases: Database[] = [];
const testDirectories: string[] = [];
afterEach(async () => {
  for (const database of openDatabases.splice(0)) await database.close();
  for (const directory of testDirectories.splice(0)) removeDirectory(directory);
});

describe("SQLite hero carousel adapter", () => {
  it("seeds only local disabled fixtures and preserves slide updates across restart", async () => {
    const directory = mkdtempSync(join(tmpdir(), "nguni-carousel-")); testDirectories.push(directory);
    const databasePath = join(directory, "carousel.sqlite");
    const storagePath = join(directory, "media");
    let database = await openLocalDatabase(databasePath); openDatabases.push(database);
    await applyMigrations(database); await seedDevelopmentDatabase(database); await seedHeroCarouselFixtures(database, storagePath);
    const now = new Date().toISOString();
    await database.prepare("INSERT INTO local_identities(id,staff_id,username,password_hash,password_salt,password_parameters,status,created_at,updated_at) VALUES('local-test-actor',NULL,'local-test-actor','test','test','test','active',?,?)").run(now, now);
    const source = new SqliteHeroCarouselDataSource(database);
    const fixtures = await source.listLocalPreview();
    expect(fixtures).toHaveLength(4);
    expect(fixtures.map((slide) => slide.imageUrl)).toEqual([
      "/development-fixtures/carousel-story.webp", "/development-fixtures/carousel-places.webp",
      "/development-fixtures/carousel-principles.webp", "/development-fixtures/carousel-community.webp",
    ]);
    expect(fixtures.every((slide) => slide.developmentFixture && !slide.enabled && !slide.publishedAt && slide.status === "draft")).toBe(true);
    expect(await source.listPublic()).toHaveLength(0);

    const updated = await source.update(fixtures[0].id, {
      mediaId: fixtures[0].mediaId, title: "Saved local landscape study", description: "Edited fixture for persistence coverage.", destination: "branches",
    }, "local-test-actor");
    expect(updated?.title).toBe("Saved local landscape study");
    await source.reorder(fixtures.map((slide) => slide.id).reverse(), "local-test-actor");
    await source.setArchived(fixtures[3].id, true, "local-test-actor");
    await source.setArchived(fixtures[3].id, false, "local-test-actor");
    expect(await database.prepare("SELECT COUNT(*) AS count FROM hero_carousel_revisions WHERE slide_id=?").get(fixtures[0].id)).toMatchObject({ count: 2 });
    expect(await database.prepare("SELECT COUNT(*) AS count FROM access_audit_events WHERE action LIKE 'hero_carousel.%'").get()).toMatchObject({ count: 4 });
    await database.close(); openDatabases.splice(openDatabases.indexOf(database), 1);

    database = await openLocalDatabase(databasePath); openDatabases.push(database); await applyMigrations(database); await seedDevelopmentDatabase(database); await seedHeroCarouselFixtures(database, storagePath);
    const reopened = new SqliteHeroCarouselDataSource(database);
    expect((await reopened.get(fixtures[0].id))?.title).toBe("Saved local landscape study");
    expect((await reopened.list({ includeArchived: true })).map((slide) => slide.id)).toEqual(fixtures.map((slide) => slide.id).reverse());
    expect((await reopened.get(fixtures[3].id))?.status).toBe("draft");
    expect(await reopened.listPublic()).toHaveLength(0);
  });
});
