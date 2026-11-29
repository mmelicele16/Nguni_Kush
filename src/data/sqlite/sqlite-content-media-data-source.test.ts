// @vitest-environment node
import { afterEach, describe, expect, it } from "vitest";
import { DatabaseSync } from "node:sqlite";
import { applyMigrations, seedDevelopmentDatabase } from "./sqlite-core.mjs";
import { SqliteContentMediaDataSource } from "./sqlite-content-media-data-source";

const databases: DatabaseSync[] = [];
function createSource() {
  const database = new DatabaseSync(":memory:"); databases.push(database); applyMigrations(database); seedDevelopmentDatabase(database);
  return { database, source: new SqliteContentMediaDataSource(database) };
}
afterEach(() => { for (const database of databases.splice(0)) database.close(); });

describe("SQLite internal content and media adapter", () => {
  it("applies schema version 2 and keeps branch drafts scoped, versioned, archived and audited", async () => {
    const { database, source } = createSource();
    expect(database.prepare("SELECT version FROM schema_migrations ORDER BY version").all()).toEqual([{ version: 1 }, { version: 2 }, { version: 3 }, { version: 4 }, { version: 5 }, { version: 6 }, { version: 7 }]);
    const category = await source.createCategory({ name: "Internal notes" });
    const record = await source.createContent({ scope: "branch", branchId: "development-branch-01", title: "Local draft", body: "Private", categoryId: category.id, tags: ["staff"] },"Synthetic local operator (operator-test)");
    expect(database.prepare("SELECT actor FROM internal_content_revisions WHERE record_id=?").get(record.id)).toEqual({actor:"Synthetic local operator (operator-test)"});
    expect(database.prepare("SELECT actor FROM audit_events WHERE action='content.created'").get()).toEqual({actor:"Synthetic local operator (operator-test)"});
    await source.setCategoryArchived(category.id, true);
    await source.updateContent(record.id, { scope: "branch", branchId: "development-branch-01", title: "Updated draft", body: "Private", categoryId: category.id, tags: ["staff"] });
    expect(await source.listContent({ scope: "branch", branchId: "development-branch-02" })).toHaveLength(0);
    expect((await source.getContent(record.id))?.revisions).toHaveLength(2);
    expect((await source.setContentArchived(record.id, true))?.status).toBe("archived");
    expect((await source.setContentArchived(record.id, false))?.status).toBe("draft");
    expect(database.prepare("SELECT action FROM audit_events WHERE action LIKE 'content.%' ORDER BY id").all()).toHaveLength(6);
  });

  it("tracks media provenance, internal review, source relationships and restores prior review state", async () => {
    const { source } = createSource();
    const base = { originalFilename: "local-reference.png", mimeType: "image/png" as const, sizeBytes: 100, width: 10, height: 10, title: "Internal reference", description: "", altText: "", scope: "organization" as const, branchId: null, sourceInformation: "User supplied reference", ownershipInformation: "Rights not verified", provenance: "client_supplied_concept" as const, sourceMediaId: null, storageKey: "11111111-1111-4111-8111-111111111111.png" };
    const original = await source.createMedia({ ...base, id: "11111111-1111-4111-8111-111111111111" });
    await source.reviewMedia(original.id, { status: "approved_internal", note: "Internal comparison only" });
    const derived = await source.createMedia({ ...base, id: "22222222-2222-4222-8222-222222222222", title: "Edited derivative", provenance: "edited_photograph", sourceMediaId: original.id, storageKey: "22222222-2222-4222-8222-222222222222.png" });
    expect(derived.sourceMediaTitle).toBe(original.title);
    expect((await source.setMediaArchived(original.id, true))?.reviewStatus).toBe("archived");
    expect((await source.setMediaArchived(original.id, false))?.reviewStatus).toBe("approved_internal");
    expect((await source.getMedia(original.id))?.revisions).toHaveLength(4);
  });
});
