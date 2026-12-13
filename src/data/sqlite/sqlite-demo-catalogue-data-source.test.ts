// @vitest-environment node
import { openLocalDatabase } from "@/data/sqlite/database.mjs";
import { existsSync, mkdtempSync, readFileSync} from "node:fs";
import { removeDirectory } from "@/test-support/remove-directory";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { applyMigrations, seedDevelopmentDatabase, seedSyntheticCatalogue } from "./sqlite-core.mjs";
import { SqliteDemoCatalogueDataSource } from "./sqlite-demo-catalogue-data-source";
import { SqliteInventoryDataSource } from "./sqlite-inventory-data-source";
import { SqliteProductInformationDataSource } from "./sqlite-product-information-data-source";

const temporary:string[]=[];
afterEach(()=>{for(const path of temporary.splice(0))removeDirectory(path);});
async function create(){const folder=mkdtempSync(join(tmpdir(),"nguni-demo-catalogue-"));temporary.push(folder);const dbPath=join(folder,"catalogue.sqlite");const db=await openLocalDatabase(dbPath);await applyMigrations(db);await seedDevelopmentDatabase(db);await seedSyntheticCatalogue(db,join(folder,"media"));return{folder,dbPath,db,source:new SqliteDemoCatalogueDataSource(db)};}

describe("synthetic merchandise catalogue adapter",()=>{
 it("seeds the 9 ngunikush.co.za demonstration products with images, coin prices, gate flags and all four branch listings",async ()=>{
   const{db,source}=await create();const result=await source.list();
   expect(result.products).toHaveLength(9);expect(new Set(result.products.map(p=>p.reference)).size).toBe(9);expect(new Set(result.products.map(p=>p.image)).size).toBe(9);
   expect(result.products.map(p=>[p.name,p.priceZarCents/100])).toEqual(expect.arrayContaining([["Single pre-roll",100],["Pre-roll 3-pack",270],["Heritage tube set",350],["Chocolate bar",120],["Cookie",60],["Fruit chews",90],["Infused tea",80],["Cap",150],["T-shirt",200]]));
   expect(result.products.every(p=>p.gallery.every(image=>existsSync(resolve("public",image.src.replace(/^\//,"")))))).toBe(true);
   expect(result.categories.map(c=>c.name)).toEqual(["Pre-rolls","Edibles","Merch"]);
   expect(result.products.every(p=>p.developmentFixture&&p.internalReviewStatus==="draft"&&p.priceZarCents>0&&p.gallery.length===1&&p.branchIds.length===4)).toBe(true);
   expect(result.products.filter(p=>p.regulated).map(p=>p.name).sort()).toEqual(["Chocolate bar","Cookie","Fruit chews","Heritage tube set","Infused tea","Pre-roll 3-pack","Single pre-roll"]);
   expect(result.products.filter(p=>!p.regulated).map(p=>p.name).sort()).toEqual(["Cap","T-shirt"]);
   expect((await source.list({branchId:"development-branch-02"})).products).toHaveLength(9);expect(await db.prepare("SELECT COUNT(*) AS count FROM product_information_media WHERE record_id LIKE 'pim-demo-nk-%'").get()).toMatchObject({count:9});expect(await db.prepare("SELECT COUNT(*) AS count FROM local_branch_inventory WHERE item_id LIKE 'stock-demo-nk-%'").get()).toMatchObject({count:36});
   const pim=new SqliteProductInformationDataSource(db);expect(await pim.list({search:"",categoryId:"",status:"",sort:"name",includeArchived:false})).toHaveLength(9);expect(await pim.get("pim-demo-nk-cap")).toMatchObject({status:"draft",media:[expect.objectContaining({primary:true})],branchAssociations:expect.arrayContaining([{id:"development-branch-01",displayName:"Branch 01 · placeholder"}])});
   await db.close();
 },30000);
 it("supports search, categories, item detail and saved fixture persistence after a database reopen",async ()=>{const{dbPath,db,source,folder}=await create();const first=await source.list({search:"pre-roll",sort:"price-desc"});expect(first.products.map(p=>p.name)).toEqual(["Heritage tube set","Pre-roll 3-pack","Single pre-roll"]);const merch=(await source.list()).categories.find(c=>c.name==="Merch")!;expect((await source.list({categoryId:merch.id})).products.map(p=>p.name).sort()).toEqual(["Cap","T-shirt"]);const item=await source.get("demo-nk-cap","development-branch-01");expect(item?.name).toBe("Cap");expect(item?.priceZarCents).toBe(15000);await db.close();const reopened=await openLocalDatabase(dbPath);await applyMigrations(reopened);await seedDevelopmentDatabase(reopened);await seedSyntheticCatalogue(reopened,join(folder,"media"));const afterRestart=await new SqliteDemoCatalogueDataSource(reopened).get("demo-nk-cap");expect(afterRestart?.name).toBe("Cap");expect(afterRestart?.priceZarCents).toBe(item?.priceZarCents);await reopened.close();},30000);
 it("retires earlier synthetic merchandise in an existing database and clears it from open baskets",async ()=>{
   const folder=mkdtempSync(join(tmpdir(),"nguni-demo-legacy-"));temporary.push(folder);const db=await openLocalDatabase(join(folder,"legacy.sqlite"));await applyMigrations(db);await seedDevelopmentDatabase(db);
   // Simulate a database created before migration 016: a legacy synthetic item, visible, in an open basket.
   const now=new Date().toISOString();await db.prepare("INSERT INTO local_identities(id,username,password_hash,password_salt,password_parameters,status,created_at,updated_at) VALUES('legacy-user','legacy-user','h','s','{}','active',?,?)").run(now,now);
   await db.prepare("INSERT INTO product_information_categories(id,name,description,parent_id,created_at,updated_at) VALUES('demo-category-apparel','Apparel','legacy',NULL,?,?)").run(now,now);
   await db.prepare("INSERT INTO product_information_records(id,internal_identifier,reference_code,display_name,description,category_id,tags_json,internal_notes,status,version,created_at,updated_at) VALUES('pim-demo-apparel-01','NK-DEMO-001','NK-DEMO-001','Fieldwork Tee','legacy','demo-category-apparel','[]','','draft',1,?,?)").run(now,now);
   await db.prepare("INSERT INTO local_inventory_items(id,reference,label,development_fixture,created_at) VALUES('stock-demo-apparel-01','NK-DEMO-001','Fieldwork Tee',1,?)").run(now);
   await db.prepare("INSERT INTO local_synthetic_catalogue(product_information_id,synthetic_price_zar_cents,inventory_item_id,internal_review_status) VALUES('pim-demo-apparel-01',28900,'stock-demo-apparel-01','draft')").run();
   await db.prepare("INSERT INTO local_synthetic_catalogue_listings(product_information_id,branch_id) VALUES('pim-demo-apparel-01','development-branch-01')").run();
   await db.prepare("INSERT INTO local_simulation_baskets(id,identity_id,branch_id,created_at,updated_at) VALUES('legacy-basket','legacy-user','development-branch-01',?,?)").run(now,now);
   await db.prepare("INSERT INTO local_simulation_basket_lines(basket_id,product_information_id,quantity,updated_at) VALUES('legacy-basket','pim-demo-apparel-01',1,?)").run(now);
   // Re-run migration 016's retirement statements exactly as shipped.
   const sql=readFileSync(resolve("src/data/sqlite/migrations/016_ngunikush_demo_catalogue_gate.sql"),"utf8").split("\n").filter(l=>!l.startsWith("ALTER")).join("\n");await db.exec(sql);
   // The nine new fixtures must seed alongside the legacy rows without reference collisions.
   await seedSyntheticCatalogue(db,join(folder,"media"));expect((await new SqliteDemoCatalogueDataSource(db).list()).products).toHaveLength(9);
   expect(await db.prepare("SELECT visible FROM local_synthetic_catalogue_listings WHERE product_information_id='pim-demo-apparel-01'").get()).toMatchObject({visible:0});
   expect(await db.prepare("SELECT COUNT(*) AS count FROM local_simulation_basket_lines WHERE product_information_id='pim-demo-apparel-01'").get()).toMatchObject({count:0});
   // The record itself is retained: foreign keys are RESTRICT and orders keep immutable snapshots.
   expect(await db.prepare("SELECT COUNT(*) AS count FROM product_information_records WHERE id='pim-demo-apparel-01'").get()).toMatchObject({count:1});
   await db.close();
 });
 it("preserves branch stock movements and thresholds after an SQLite restart",async ()=>{const{dbPath,db,folder}=await create();const now=new Date().toISOString();await db.prepare("INSERT INTO local_identities(id,username,password_hash,password_salt,password_parameters,status,created_at,updated_at) VALUES('demo-inventory-actor','demo-inventory-actor','hash','salt','{}','active',?,?)").run(now,now);const before=(await new SqliteInventoryDataSource(db).list("development-branch-01")).find(record=>record.reference==="NK-DEMO-101")!;const inventory=new SqliteInventoryDataSource(db);await inventory.record({itemId:before.itemId,branchId:before.branchId,kind:"receipt",delta:7,reason:"Synthetic persistence verification",actorId:"demo-inventory-actor",actorLabel:"Local test operator"});await inventory.setThreshold(before.itemId,before.branchId,3,"demo-inventory-actor");await db.close();const reopened=await openLocalDatabase(dbPath);await applyMigrations(reopened);await seedDevelopmentDatabase(reopened);await seedSyntheticCatalogue(reopened,join(folder,"media"));const after=(await new SqliteInventoryDataSource(reopened).list("development-branch-01")).find(record=>record.itemId===before.itemId)!;expect(after.onHand).toBe(7);expect(after.lowStockThreshold).toBe(3);expect((await new SqliteInventoryDataSource(reopened).movements("development-branch-01")).some(movement=>movement.itemId===before.itemId&&movement.delta===7)).toBe(true);await reopened.close();},30000);
});
