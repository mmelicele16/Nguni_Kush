import type { BranchCatalogue, StorefrontHomeData, StorefrontProduct } from "../domain/models";

/**
 * Storefront reads required by the application. Implementations belong in
 * src/data, never inside this feature. Keeping this async allows a future
 * persistence adapter without changing the storefront components.
 */
export interface StorefrontDataSource {
  getHomeData(): Promise<StorefrontHomeData>;
  getProductById(id: string): Promise<StorefrontProduct | null>;
  getBranchCatalogue(branchId: string): Promise<BranchCatalogue | null>;
}

export async function getStorefrontHome(
  dataSource: StorefrontDataSource,
): Promise<StorefrontHomeData> {
  return await dataSource.getHomeData();
}

export async function getStorefrontProduct(
  dataSource: StorefrontDataSource,
  id: string,
): Promise<StorefrontProduct | null> {
  return await dataSource.getProductById(id);
}

export async function getStorefrontBranchCatalogue(
  dataSource: StorefrontDataSource,
  branchId: string,
): Promise<BranchCatalogue | null> {
  return await dataSource.getBranchCatalogue(branchId);
}
