import { randomUUID } from "node:crypto";
import { getDevelopmentDatabase } from "./sqlite-core.mjs";
import type { InventoryDataSource } from "@/features/inventory/domain/data-source";
import type { BranchInventoryRecord, InventoryMovement, InventoryMovementKind } from "@/features/inventory/domain/models";

type Row = { item_id: string; reference: string; label: string; branch_id: string; on_hand: number; low_stock_threshold: number; updated_at: string; };
const db = () => getDevelopmentDatabase();
const select = `SELECT i.id AS item_id,i.reference,i.label,s.branch_id,s.on_hand,s.low_stock_threshold,s.updated_at FROM local_inventory_items i JOIN local_branch_inventory s ON s.item_id=i.id`;
function map(row: Row): BranchInventoryRecord { return { itemId: row.item_id, reference: row.reference, label: row.label, branchId: row.branch_id, onHand: row.on_hand, lowStockThreshold: row.low_stock_threshold, lowStock: row.on_hand <= row.low_stock_threshold, developmentFixture: true, updatedAt: row.updated_at }; }

export class SqliteInventoryDataSource implements InventoryDataSource {
  constructor(private readonly database = db()) {}
  list(branchId?: string) {
    const rows = branchId ? this.database.prepare(`${select} WHERE s.branch_id=? ORDER BY i.reference`).all(branchId) : this.database.prepare(`${select} ORDER BY s.branch_id,i.reference`).all();
    return (rows as Row[]).map(map);
  }
  movements(branchId?: string): InventoryMovement[] {
    const query = `SELECT m.id,m.item_id,m.branch_id,m.kind,m.delta,m.reason,m.occurred_at,NULL AS counted_quantity,NULL AS system_quantity,i.reference,i.label,COALESCE(a.display_name,a.username,'Local development user') AS actor FROM local_inventory_movements m JOIN local_inventory_items i ON i.id=m.item_id LEFT JOIN local_identities a ON a.id=m.actor_identity_id WHERE m.kind<>'count_reconciliation' UNION ALL SELECT c.id,c.item_id,c.branch_id,'count_reconciliation' AS kind,c.discrepancy AS delta,c.reason,c.occurred_at,c.counted_quantity,c.system_quantity,i.reference,i.label,COALESCE(a.display_name,a.username,'Local development user') AS actor FROM local_inventory_count_events c JOIN local_inventory_items i ON i.id=c.item_id LEFT JOIN local_identities a ON a.id=c.actor_identity_id`;
    const rows = (branchId ? this.database.prepare(`SELECT * FROM (${query}) WHERE branch_id=? ORDER BY occurred_at DESC LIMIT 250`).all(branchId) : this.database.prepare(`SELECT * FROM (${query}) ORDER BY occurred_at DESC LIMIT 250`).all()) as Array<{id:string;item_id:string;reference:string;label:string;branch_id:string;kind:InventoryMovementKind;delta:number;reason:string;actor:string;occurred_at:string;counted_quantity:number|null;system_quantity:number|null}>;
    return rows.map((row) => ({ id:row.id,itemId:row.item_id,reference:row.reference,label:row.label,branchId:row.branch_id,kind:row.kind,delta:row.delta,reason:row.reason,actor:row.actor,occurredAt:row.occurred_at,...(row.counted_quantity===null?{}:{countedQuantity:row.counted_quantity,systemQuantity:row.system_quantity??0}) }));
  }
  setThreshold(itemId: string, branchId: string, threshold: number, actorId: string): BranchInventoryRecord {
    const connection = this.database; connection.exec("BEGIN IMMEDIATE;");
    try {
      const result = connection.prepare("UPDATE local_branch_inventory SET low_stock_threshold=?,updated_at=? WHERE item_id=? AND branch_id=?").run(threshold,new Date().toISOString(),itemId,branchId);
      if (Number(result.changes) !== 1) throw new Error("Inventory record not found for this branch.");
      connection.prepare("INSERT INTO access_audit_events(actor_identity_id,branch_id,action,occurred_at,details_json) VALUES(?,?,?,?,?)").run(actorId,branchId,"inventory.threshold_updated",new Date().toISOString(),JSON.stringify({itemId,threshold}));
      connection.exec("COMMIT;");
    } catch (error) { connection.exec("ROLLBACK;"); throw error; }
    const row = connection.prepare(`${select} WHERE i.id=? AND s.branch_id=?`).get(itemId,branchId) as Row | undefined;
    if (!row) throw new Error("Inventory record not found."); return map(row);
  }
  record(input: {itemId:string;branchId:string;kind:InventoryMovementKind;delta:number;reason:string;actorId:string;actorLabel:string}): InventoryMovement {
    const connection=this.database; const timestamp=new Date().toISOString(); const id=randomUUID(); connection.exec("BEGIN IMMEDIATE;");
    try {
      const row=connection.prepare(`${select} WHERE i.id=? AND s.branch_id=?`).get(input.itemId,input.branchId) as Row|undefined;
      if(!row) throw new Error("Inventory record not found for this branch.");
      const next=row.on_hand+input.delta; if(next<0) throw new Error("The movement would make on-hand quantity negative.");
      connection.prepare("UPDATE local_branch_inventory SET on_hand=?,updated_at=? WHERE item_id=? AND branch_id=?").run(next,timestamp,input.itemId,input.branchId);
      connection.prepare("INSERT INTO local_inventory_movements(id,item_id,branch_id,kind,delta,reason,actor_identity_id,occurred_at) VALUES(?,?,?,?,?,?,?,?)").run(id,input.itemId,input.branchId,input.kind,input.delta,input.reason,input.actorId,timestamp);
      connection.prepare("INSERT INTO access_audit_events(actor_identity_id,branch_id,action,occurred_at,details_json) VALUES(?,?,?,?,?)").run(input.actorId,input.branchId,"inventory.movement_recorded",timestamp,JSON.stringify({itemId:input.itemId,kind:input.kind,delta:input.delta,reason:input.reason}));
      connection.exec("COMMIT;");
      return {id,itemId:input.itemId,reference:row.reference,label:row.label,branchId:input.branchId,kind:input.kind,delta:input.delta,reason:input.reason,actor:input.actorLabel,occurredAt:timestamp};
    } catch(error) { connection.exec("ROLLBACK;"); throw error; }
  }
  reconcileCount(input:{itemId:string;branchId:string;countedQuantity:number;reason:string;actorId:string;actorLabel:string}):InventoryMovement{
    const connection=this.database;const timestamp=new Date().toISOString();const id=randomUUID();connection.exec("BEGIN IMMEDIATE;");
    try{
      const row=connection.prepare(`${select} WHERE i.id=? AND s.branch_id=?`).get(input.itemId,input.branchId) as Row|undefined;
      if(!row)throw new Error("Inventory record not found for this branch.");
      const discrepancy=input.countedQuantity-row.on_hand;
      if(discrepancy!==0){connection.prepare("UPDATE local_branch_inventory SET on_hand=?,updated_at=? WHERE item_id=? AND branch_id=?").run(input.countedQuantity,timestamp,input.itemId,input.branchId);connection.prepare("INSERT INTO local_inventory_movements(id,item_id,branch_id,kind,delta,reason,actor_identity_id,occurred_at) VALUES(?,?,?,'count_reconciliation',?,?,?,?)").run(randomUUID(),input.itemId,input.branchId,discrepancy,input.reason,input.actorId,timestamp);}
      connection.prepare("INSERT INTO local_inventory_count_events(id,item_id,branch_id,counted_quantity,system_quantity,discrepancy,reason,actor_identity_id,occurred_at) VALUES(?,?,?,?,?,?,?,?,?)").run(id,input.itemId,input.branchId,input.countedQuantity,row.on_hand,discrepancy,input.reason,input.actorId,timestamp);
      connection.prepare("INSERT INTO access_audit_events(actor_identity_id,branch_id,action,occurred_at,details_json) VALUES(?,?,?,?,?)").run(input.actorId,input.branchId,"inventory.count_reconciled",timestamp,JSON.stringify({itemId:input.itemId,countedQuantity:input.countedQuantity,systemQuantity:row.on_hand,discrepancy,reason:input.reason}));
      connection.exec("COMMIT;");return{id,itemId:input.itemId,reference:row.reference,label:row.label,branchId:input.branchId,kind:"count_reconciliation",delta:discrepancy,reason:input.reason,actor:input.actorLabel,occurredAt:timestamp};
    }catch(error){connection.exec("ROLLBACK;");throw error;}
  }
}
