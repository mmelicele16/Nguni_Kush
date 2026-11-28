import { SqliteManagementDataSource } from "@/data/sqlite/sqlite-management-data-source";
import type { ManagementDataSource } from "@/features/management/domain/models";

let managementDataSource: ManagementDataSource | undefined;

export function getManagementDataSource(): ManagementDataSource {
  managementDataSource ??= new SqliteManagementDataSource();
  return managementDataSource;
}

export function isDevelopmentManagementAvailable(): boolean {
  return process.env.NODE_ENV === "development";
}
