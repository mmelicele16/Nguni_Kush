// @vitest-environment node
import { describe, expect, it } from "vitest";
import { openDatabase } from "@/data/sqlite/database.mjs";
import { applyMigrations, seedDevelopmentDatabase } from "./sqlite-core.mjs";
import { SqliteInventoryDataSource } from "./sqlite-inventory-data-source";

describe("local neutral inventory adapter",()=>{
  it("seeds fixture references across branches with zero initial stock",async ()=>{
    const database=await openDatabase({ kind: "memory", url: ":memory:", label: ":memory:" });await applyMigrations(database);await seedDevelopmentDatabase(database);
    const source=new SqliteInventoryDataSource(database);const all=await source.list();
    expect(all).toHaveLength(20);expect(all.every((item)=>item.developmentFixture&&item.onHand===0)).toBe(true);
    expect(await source.list("development-branch-01")).toHaveLength(5);await database.close();
  });
  it("records atomic, attributable movements and rejects negative stock without appending",async ()=>{
    const database=await openDatabase({ kind: "memory", url: ":memory:", label: ":memory:" });await applyMigrations(database);await seedDevelopmentDatabase(database);
    await database.prepare("INSERT INTO local_identities(id,username,password_hash,password_salt,password_parameters,status,created_at,updated_at) VALUES('test-actor','tester','hash','salt','{}','active',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)").run();
    const source=new SqliteInventoryDataSource(database);const item=(await source.list("development-branch-01"))[0];
    await source.record({itemId:item.itemId,branchId:item.branchId,kind:"receipt",delta:4,reason:"Synthetic test receipt",actorId:"test-actor",actorLabel:"Test operator"});
    expect((await source.list(item.branchId)).find((record)=>record.itemId===item.itemId)?.onHand).toBe(4);
    await expect((async ()=>await source.record({itemId:item.itemId,branchId:item.branchId,kind:"adjustment",delta:-5,reason:"Would go below zero",actorId:"test-actor",actorLabel:"Test operator"}))()).rejects.toThrow("negative");
    expect(await source.movements(item.branchId)).toHaveLength(1);
    expect(await database.prepare("SELECT COUNT(*) AS count FROM access_audit_events WHERE action='inventory.movement_recorded'").get()).toEqual({count:1});
    await source.setThreshold(item.itemId,item.branchId,5,"test-actor");
    expect((await source.list(item.branchId)).find((record)=>record.itemId===item.itemId)?.lowStock).toBe(true);await database.close();
  });
  it("records an exact count, reconciles discrepancy atomically, and retains zero-discrepancy counts",async ()=>{
    const database=await openDatabase({ kind: "memory", url: ":memory:", label: ":memory:" });await applyMigrations(database);await seedDevelopmentDatabase(database);
    await database.prepare("INSERT INTO local_identities(id,username,password_hash,password_salt,password_parameters,status,created_at,updated_at) VALUES('counter','counter','hash','salt','{}','active',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)").run();
    const source=new SqliteInventoryDataSource(database);const item=(await source.list("development-branch-01"))[0];
    await source.record({itemId:item.itemId,branchId:item.branchId,kind:"receipt",delta:6,reason:"Starting test balance",actorId:"counter",actorLabel:"Counter"});
    const result=await source.reconcileCount({itemId:item.itemId,branchId:item.branchId,countedQuantity:4,reason:"Cycle count",actorId:"counter",actorLabel:"Counter"});
    expect(result.delta).toBe(-2);expect((await source.list(item.branchId)).find((record)=>record.itemId===item.itemId)?.onHand).toBe(4);
    await source.reconcileCount({itemId:item.itemId,branchId:item.branchId,countedQuantity:4,reason:"Confirmed count",actorId:"counter",actorLabel:"Counter"});
    expect(await database.prepare("SELECT COUNT(*) AS count FROM local_inventory_count_events").get()).toEqual({count:2});
    expect((await source.movements(item.branchId)).filter((movement)=>movement.kind==="count_reconciliation")).toHaveLength(2);await database.close();
  });
});
