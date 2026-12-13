import type { ManagedBranch } from "@/features/management/domain/models";
import { getManagementDataSource } from "@/server/management";

export async function resolveDevelopmentBranch(branchId?: string | string[]): Promise<ManagedBranch | null> {
  const id = Array.isArray(branchId) ? branchId[0] : branchId;
  if (!id) return null;
  return await getManagementDataSource().getBranch(id);
}

export async function getDefaultDevelopmentBranch(): Promise<ManagedBranch> {
  const branches = await getManagementDataSource().listBranches({ includeInactive: true });
  if (branches.length === 0) throw new Error("No local development branch records are available.");
  return branches[0];
}
