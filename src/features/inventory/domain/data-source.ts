import type { BranchInventoryRecord, InventoryMovement, InventoryMovementKind } from "./models";

export interface InventoryDataSource {
  list(branchId?: string): BranchInventoryRecord[];
  movements(branchId?: string): InventoryMovement[];
  setThreshold(itemId: string, branchId: string, threshold: number, actorId: string): BranchInventoryRecord;
  record(input: { itemId: string; branchId: string; kind: InventoryMovementKind; delta: number; reason: string; actorId: string; actorLabel: string }): InventoryMovement;
  reconcileCount(input: { itemId:string; branchId:string; countedQuantity:number; reason:string; actorId:string; actorLabel:string }): InventoryMovement;
}
