import type { BranchInventoryRecord, InventoryMovement, InventoryMovementKind } from "./models";

export interface InventoryDataSource {
  list(branchId?: string): Promise<BranchInventoryRecord[]>;
  movements(branchId?: string): Promise<InventoryMovement[]>;
  setThreshold(itemId: string, branchId: string, threshold: number, actorId: string): Promise<BranchInventoryRecord>;
  record(input: { itemId: string; branchId: string; kind: InventoryMovementKind; delta: number; reason: string; actorId: string; actorLabel: string }): Promise<InventoryMovement>;
  reconcileCount(input: { itemId:string; branchId:string; countedQuantity:number; reason:string; actorId:string; actorLabel:string }): Promise<InventoryMovement>;
}
