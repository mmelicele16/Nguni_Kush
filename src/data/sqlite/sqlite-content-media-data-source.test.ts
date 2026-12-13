// @vitest-environment node
import { afterEach, describe, expect, it } from "vitest";
import { mkdtempSync } from "node:fs";
import { removeDirectory } from "@/test-support/remove-directory";
import { openDatabase, openLocalDatabase, type Database } from "@/data/sqlite/database.mjs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { LocalMediaFileStorage } from "./local-media-file-storage";
import { applyMigrations, seedDevelopmentDatabase } from "./sqlite-core.mjs";
import { SqliteContentMediaDataSource } from "./sqlite-content-media-data-source";

const databases: Database[] = [];
async function createSource() {
  const database = await openDatabase({ kind: "memory", url: ":memory:", label: ":memory:" }); databases.push(database); await applyMigrations(database); await seedDevelopmentDatabase(database);
  return { database, source: new SqliteContentMediaDataSource(database) };
}
afterEach(async () => { for (const database of databases.splice(0)) await database.close(); });

describe("SQLite internal content and media adapter", () => {
  it("applies schema version 2 and keeps branch drafts scoped, versioned, archived and audited", async () => {
    const { database, source } = await createSource();
    expect(await database.prepare("SELECT version FROM schema_migrations ORDER BY version").all()).toEqual([{ version: 1 }, { version: 2 }, { version: 3 }, { version: 4 }, { version: 5 }, { version: 6 }, { version: 7 }, { version: 8 }, { version: 9 }, {version:10}, {version:11},{version:12},{version:13},{version:14},{version:15},{version:16},{ version: 17 }, { version: 18 }, { version: 19 }]);
    const category = await source.createCategory({ name: "Internal notes" });
    const record = await source.createContent({ scope: "branch", branchId: "development-branch-01", title: "Local draft", body: "Private", categoryId: category.id, tags: ["staff"] },"Synthetic local operator (operator-test)");
    expect(await database.prepare("SELECT actor FROM internal_content_revisions WHERE record_id=?").get(record.id)).toEqual({actor:"Synthetic local operator (operator-test)"});
    expect(await database.prepare("SELECT actor FROM audit_events WHERE action='content.created'").get()).toEqual({actor:"Synthetic local operator (operator-test)"});
    await source.setCategoryArchived(category.id, true);
    await source.updateContent(record.id, { scope: "branch", branchId: "development-branch-01", title: "Updated draft", body: "Private", categoryId: category.id, tags: ["staff"] });
    expect(await source.listContent({ scope: "branch", branchId: "development-branch-02" })).toHaveLength(0);
    expect((await source.getContent(record.id))?.revisions).toHaveLength(2);
    expect((await source.setContentArchived(record.id, true))?.status).toBe("archived");
    expect((await source.setContentArchived(record.id, false))?.status).toBe("draft");
    expect(await database.prepare("SELECT action FROM audit_events WHERE action LIKE 'content.%' ORDER BY id").all()).toHaveLength(6);
  });

  it("tracks media provenance, internal review, source relationships and restores prior review state", async () => {
    const { source } = await createSource();
    const base = { originalFilename: "local-reference.png", mimeType: "image/png" as const, sizeBytes: 100, width: 10, height: 10, title: "Internal reference", description: "", altText: "", scope: "organization" as const, branchId: null, sourceInformation: "User supplied reference", ownershipInformation: "Rights not verified", provenance: "client_supplied_concept" as const, sourceMediaId: null, storageKey: "11111111-1111-4111-8111-111111111111.png" };
    const original = await source.createMedia({ ...base, id: "11111111-1111-4111-8111-111111111111" });
    await source.reviewMedia(original.id, { status: "approved_internal", note: "Internal comparison only" });
    const derived = await source.createMedia({ ...base, id: "22222222-2222-4222-8222-222222222222", title: "Edited derivative", provenance: "edited_photograph", sourceMediaId: original.id, storageKey: "22222222-2222-4222-8222-222222222222.png" });
    expect(derived.sourceMediaTitle).toBe(original.title);
    expect(original.versionNumber).toBe(1);expect(derived.versionNumber).toBe(2);
    await expect(source.createMedia({ ...base, id: "33333333-3333-4333-8333-333333333333", title: "Invalid nested derivative", provenance: "edited_photograph", sourceMediaId: derived.id, storageKey: "33333333-3333-4333-8333-333333333333.png" })).rejects.toThrow("original source image");
    await expect(source.createMedia({ ...base, id: "44444444-4444-4444-8444-444444444444", title: "Cross-branch derivative", scope: "branch", branchId: "development-branch-02", provenance: "edited_photograph", sourceMediaId: original.id, storageKey: "44444444-4444-4444-8444-444444444444.png" })).rejects.toThrow("same organisation or branch association");
    expect((await source.setMediaArchived(original.id, true))?.reviewStatus).toBe("archived");
    expect((await source.setMediaArchived(original.id, false))?.reviewStatus).toBe("approved_internal");
    expect((await source.getMedia(original.id))?.revisions).toHaveLength(4);
    expect((await source.setMediaArchived(derived.id, true))?.reviewStatus).toBe("archived");
    expect((await source.getMedia(original.id))?.reviewStatus).toBe("approved_internal");
    expect((await source.setMediaArchived(derived.id, false))?.reviewStatus).toBe("draft");
  });

  it("persists media collections, hashes, transforms, quality settings, and safe review history",async()=>{
    const {database,source}=await createSource();const now=new Date().toISOString();
    await database.prepare("INSERT INTO staff_members(id,staff_identifier,display_name,status,created_at,updated_at) VALUES('staff-reviewer','reviewer','Local reviewer','active',?,?)").run(now,now);
    await database.prepare("INSERT INTO local_identities(id,staff_id,username,password_hash,password_salt,password_parameters,status,created_at,updated_at) VALUES('identity-author',NULL,'author','test','test','test','active',?,?),( 'identity-reviewer','staff-reviewer','reviewer','test','test','test','active',?,?)").run(now,now,now,now);
    await database.prepare("INSERT INTO identity_role_assignments(identity_id,role_id,assigned_at) VALUES('identity-reviewer','head-office-reviewer',?)").run(now);
    await database.prepare("INSERT INTO identity_role_assignments(identity_id,role_id,assigned_at) VALUES('identity-author','head-office-reviewer',?)").run(now);
    const base={originalFilename:"synthetic.png",mimeType:"image/png" as const,sizeBytes:20,width:2,height:2,title:"Synthetic image",description:"",altText:"",scope:"organization" as const,branchId:null,sourceInformation:"Synthetic test",ownershipInformation:"Rights not verified",provenance:"original_photograph" as const,sourceMediaId:null,storageKey:"33333333-3333-4333-8333-333333333333.png",contentSha256:"a".repeat(64),hasTransparency:true,transformationMetadata:{}};
    const original=await source.createMedia({...base,id:"33333333-3333-4333-8333-333333333333"},"identity-author");
    const duplicate=await source.createMedia({...base,id:"44444444-4444-4444-8444-444444444444",storageKey:"44444444-4444-4444-8444-444444444444.png"},"identity-author");
    expect((await source.getMedia(original.id))?.duplicateCount).toBe(2);expect(duplicate.hasTransparency).toBe(true);
    const collection=await source.saveCollection({name:"Synthetic corporate marks",description:"Test-only collection"},"identity-author");
    expect(await source.setMediaCollections(original.id,[collection.id],"identity-author")).toMatchObject({collectionIds:[collection.id]});
    const limits=await source.getQualitySettings();const changed=await source.saveQualitySettings({...limits,maxWidth:2048},"identity-author");expect(changed.maxWidth).toBe(2048);
    await expect(source.submitMediaForReview(original.id,"identity-author","Author")).rejects.toThrow("Assign an internal reviewer");
    await source.assignMediaReviewer(original.id,"identity-author","identity-author","Author");
    await source.submitMediaForReview(original.id,"identity-author","Author");
    await expect(source.decideMediaReview(original.id,"approved_internal","Cannot self approve","identity-author","Author")).rejects.toThrow("submitter cannot review");
    await source.assignMediaReviewer(original.id,"identity-reviewer","identity-author","Author");
    const changes=await source.decideMediaReview(original.id,"changes_requested","Please adjust the crop.","identity-reviewer","Reviewer");expect(changes?.reviewStatus).toBe("changes_requested");
    const resubmitted=await source.submitMediaForReview(original.id,"identity-author","Author");expect(resubmitted?.reviewStatus).toBe("pending_review");
    const approved=await source.decideMediaReview(original.id,"approved_internal","Internal quality review only","identity-reviewer","Reviewer");
    expect(approved?.reviewStatus).toBe("approved_internal");expect(approved?.reviewEvents).toHaveLength(6);
    await source.assignMediaReviewer(duplicate.id,"identity-reviewer","identity-author","Author");await source.submitMediaForReview(duplicate.id,"identity-author","Author");const rejected=await source.decideMediaReview(duplicate.id,"rejected","Rights information needs review.","identity-reviewer","Reviewer");expect(rejected?.reviewStatus).toBe("rejected");expect(rejected?.reviewEvents?.at(-1)?.note).toBe("Rights information needs review.");
    expect(await database.prepare("SELECT COUNT(*) n FROM audit_events WHERE action LIKE 'media.%'").get()).toMatchObject({n:14});
    await source.setCollectionArchived(collection.id,true,"identity-author");expect((await source.listCollections(true)).find(c=>c.id===collection.id)?.archived).toBe(true);
  });

  it("retains Visual Studio metadata, collection membership, and review history after reopening SQLite",async()=>{
    const directory=mkdtempSync(join(tmpdir(),"nguni-visual-studio-reopen-"));const path=join(directory,"media.sqlite");
    try {
      let database=await openLocalDatabase(path);await applyMigrations(database);await seedDevelopmentDatabase(database);const now=new Date().toISOString();await database.prepare("INSERT INTO local_identities(id,staff_id,username,password_hash,password_salt,password_parameters,status,created_at,updated_at) VALUES('author-id',NULL,'author','x','x','{}','active',?,?),( 'reviewer-id',NULL,'reviewer','x','x','{}','active',?,?)").run(now,now,now,now);await database.prepare("INSERT INTO identity_role_assignments(identity_id,role_id,assigned_at) VALUES('reviewer-id','head-office-reviewer',?)").run(now);let source=new SqliteContentMediaDataSource(database);const storageDirectory=directory;let storage=new LocalMediaFileStorage(storageDirectory);
      const originalId="44444444-4444-4444-8444-444444444444",mediaId="55555555-5555-4555-8555-555555555555";const originalBytes=Buffer.from("synthetic original bytes"),derivativeBytes=Buffer.from("synthetic derivative bytes");const originalKey=await storage.store(originalId,{mimeType:"image/png",extension:"png",width:4,height:3},originalBytes);const derivativeKey=await storage.store(mediaId,{mimeType:"image/png",extension:"png",width:4,height:3},derivativeBytes);
      const original=await source.createMedia({id:originalId,originalFilename:"local-original.png",mimeType:"image/png",sizeBytes:originalBytes.length,width:4,height:3,title:"Synthetic original",description:"",altText:"",scope:"organization",branchId:null,sourceInformation:"Synthetic test fixture",ownershipInformation:"Rights not verified",provenance:"original_photograph",sourceMediaId:null,storageKey:originalKey,contentSha256:"a".repeat(64),hasTransparency:true,transformationMetadata:{}});
      const media=await source.createMedia({id:mediaId,originalFilename:"local-synthetic.png",mimeType:"image/png",sizeBytes:derivativeBytes.length,width:4,height:3,title:"Synthetic derivative",description:"",altText:"",scope:"organization",branchId:null,sourceInformation:"Synthetic test fixture",ownershipInformation:"Rights not verified",provenance:"edited_photograph",sourceMediaId:original.id,storageKey:derivativeKey,contentSha256:"b".repeat(64),hasTransparency:true,transformationMetadata:{rotateDegrees:90,width:4,height:3}});
      const collection=await source.saveCollection({name:"Synthetic persistent set",description:"Test only"},"Synthetic reviewer");await source.setMediaCollections(media.id,[collection.id],"Synthetic curator");await source.assignMediaReviewer(media.id,"reviewer-id","author-id","Synthetic curator");await source.submitMediaForReview(media.id,"author-id","Synthetic author");
      await database.close();database=await openLocalDatabase(path);await applyMigrations(database);source=new SqliteContentMediaDataSource(database);storage=new LocalMediaFileStorage(storageDirectory);
      const restored=await source.getMedia(media.id);expect(restored).toMatchObject({contentSha256:"b".repeat(64),hasTransparency:true,sourceMediaId:original.id,versionNumber:2,transformationMetadata:{rotateDegrees:90,width:4,height:3},collectionIds:[collection.id],assignedReviewerIdentityId:"reviewer-id",reviewStatus:"pending_review"});expect(restored?.reviewEvents).toHaveLength(2);expect(await source.listCollections()).toContainEqual(expect.objectContaining({id:collection.id,name:"Synthetic persistent set"}));expect(await storage.read(derivativeKey)).toEqual(derivativeBytes);expect(await storage.read(originalKey)).toEqual(originalBytes);await database.close();
    } finally { removeDirectory(directory); }
  });
});
