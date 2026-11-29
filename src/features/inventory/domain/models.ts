export type InventoryMovementKind = "receipt" | "adjustment" | "count_reconciliation";
export interface BranchInventoryRecord {
  readonly itemId: string; readonly reference: string; readonly label: string; readonly branchId: string;
  readonly onHand: number; readonly lowStockThreshold: number; readonly lowStock: boolean; readonly developmentFixture: true;
  readonly updatedAt: string;
}
export interface InventoryMovement {
  readonly id: string; readonly itemId: string; readonly reference: string; readonly label: string;
  readonly branchId: string; readonly kind: InventoryMovementKind; readonly delta: number;
  readonly reason: string; readonly actor: string; readonly occurredAt: string; readonly countedQuantity?:number; readonly systemQuantity?:number;
}
