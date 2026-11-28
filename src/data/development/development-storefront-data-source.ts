import type { StorefrontDataSource } from "@/features/storefront/application/storefront-data-source";
import { developmentStorefrontFixtures } from "./storefront-fixtures";

/** Read-only adapter over synthetic development fixtures. */
export class DevelopmentStorefrontDataSource implements StorefrontDataSource {
  async getHomeData() {
    return developmentStorefrontFixtures;
  }

  async getProductById(id: string) {
    return (
      developmentStorefrontFixtures.featuredProducts.find(
        (product) => product.id === id,
      ) ?? null
    );
  }

  async getBranchCatalogue(branchId: string) {
    const isKnownPlaceholder = developmentStorefrontFixtures.branches.some(
      (branch) => branch.id === branchId,
    );

    return isKnownPlaceholder ? { branchId, listings: [] } : null;
  }
}
