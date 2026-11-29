import { SqliteInventoryDataSource } from "@/data/sqlite/sqlite-inventory-data-source";
import type { InventoryDataSource } from "@/features/inventory/domain/data-source";
let source: InventoryDataSource | undefined;
export function getInventoryDataSource() { source ??= new SqliteInventoryDataSource(); return source; }
