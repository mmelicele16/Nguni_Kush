// @vitest-environment node
import { DatabaseSync } from "node:sqlite";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { applyMigrations, seedDevelopmentDatabase, seedSyntheticCatalogue } from "./sqlite-core.mjs";
import { SqliteDemoCatalogueDataSource } from "./sqlite-demo-catalogue-data-source";
import { SqliteInventoryDataSource } from "./sqlite-inventory-data-source";
import { SqliteProductInformationDataSource } from "./sqlite-product-information-data-source";

const temporary:string[]=[];
afterEach(()=>{for(const path of temporary.splice(0))rmSync(path,{recursive:true,force:true});});
function create(){const folder=mkdtempSync(join(tmpdir(),"nguni-demo-catalogue-"));temporary.push(folder);const dbPath=join(folder,"catalogue.sqlite");const db=new DatabaseSync(dbPath);applyMigrations(db);seedDevelopmentDatabase(db);seedSyntheticCatalogue(db,join(folder,"media"));return{folder,dbPath,db,source:new SqliteDemoCatalogueDataSource(db)};}

describe("synthetic merchandise catalogue adapter",()=>{
 it("seeds 40 distinct draft product records, individual local images and all four branch listings",()=>{
   const{db,source}=create();const result=source.list();
   expect(result.products).toHaveLength(40);expect(new Set(result.products.map(p=>p.reference)).size).toBe(40);expect(new Set(result.products.map(p=>p.name)).size).toBe(40);expect(new Set(result.products.map(p=>p.image)).size).toBe(40);
   expect(result.products.every(p=>p.gallery.every(image=>existsSync(resolve("public",image.src.replace(/^\//,"")))))).toBe(true);
   expect(result.categories).toHaveLength(5);expect(result.products.every(p=>p.developmentFixture&&p.internalReviewStatus==="draft"&&p.priceZarCents>0&&p.gallery.length===2)).toBe(true);expect(result.products.every(p=>p.branchIds.length===4)).toBe(true);expect(source.list({branchId:"development-branch-02"}).products).toHaveLength(40);expect(db.prepare("SELECT COUNT(*) AS count FROM product_information_media WHERE record_id LIKE 'pim-demo-%'").get()).toMatchObject({count:80});expect(db.prepare("SELECT COUNT(*) AS count FROM local_branch_inventory WHERE item_id LIKE 'stock-demo-%'").get()).toMatchObject({count:160});
   const pim=new SqliteProductInformationDataSource(db);expect(pim.list({search:"",categoryId:"",status:"",sort:"name",includeArchived:false})).toHaveLength(40);expect(pim.get("pim-demo-apparel-01")).toMatchObject({status:"draft",media:[expect.objectContaining({primary:true}),expect.objectContaining({primary:false})],branchAssociations:expect.arrayContaining([{id:"development-branch-01",displayName:"Branch 01 · placeholder"}])});
   db.close();
 },30000);
 it("supports search, categories, item detail and saved fixture persistence after a database reopen",()=>{const{dbPath,db,source,folder}=create();const first=source.list({search:"canvas",sort:"price-desc"});expect(first.products.length).toBeGreaterThan(0);expect(first.products.every(p=>`${p.name} ${p.reference} ${p.category}`.toLowerCase().includes("canvas"))).toBe(true);const category=source.list().categories[0];expect(source.list({categoryId:category.id}).products).toHaveLength(8);const item=source.get("demo-apparel-01","development-branch-01");expect(item?.name).toBe("Fieldwork Tee");db.close();const reopened=new DatabaseSync(dbPath);applyMigrations(reopened);seedDevelopmentDatabase(reopened);seedSyntheticCatalogue(reopened,join(folder,"media"));const afterRestart=new SqliteDemoCatalogueDataSource(reopened).get("demo-apparel-01");expect(afterRestart?.name).toBe("Fieldwork Tee");expect(afterRestart?.priceZarCents).toBe(item?.priceZarCents);reopened.close();},30000);
 it("preserves branch stock movements and thresholds after an SQLite restart",()=>{const{dbPath,db,folder}=create();const now=new Date().toISOString();db.prepare("INSERT INTO local_identities(id,username,password_hash,password_salt,password_parameters,status,created_at,updated_at) VALUES('demo-inventory-actor','demo-inventory-actor','hash','salt','{}','active',?,?)").run(now,now);const before=new SqliteInventoryDataSource(db).list("development-branch-01").find(record=>record.reference==="NK-DEMO-001")!;const inventory=new SqliteInventoryDataSource(db);inventory.record({itemId:before.itemId,branchId:before.branchId,kind:"receipt",delta:7,reason:"Synthetic persistence verification",actorId:"demo-inventory-actor",actorLabel:"Local test operator"});inventory.setThreshold(before.itemId,before.branchId,3,"demo-inventory-actor");db.close();const reopened=new DatabaseSync(dbPath);applyMigrations(reopened);seedDevelopmentDatabase(reopened);seedSyntheticCatalogue(reopened,join(folder,"media"));const after=new SqliteInventoryDataSource(reopened).list("development-branch-01").find(record=>record.itemId===before.itemId)!;expect(after.onHand).toBe(7);expect(after.lowStockThreshold).toBe(3);expect(new SqliteInventoryDataSource(reopened).movements("development-branch-01").some(movement=>movement.itemId===before.itemId&&movement.delta===7)).toBe(true);reopened.close();},30000);
});
