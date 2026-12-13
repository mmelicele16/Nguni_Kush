import {
  getStorefrontHome,
  getStorefrontProduct,
  getStorefrontBranchCatalogue,
} from "@/features/storefront/application/storefront-data-source";
import type { StorefrontDataSource } from "@/features/storefront/application/storefront-data-source";
import { DevelopmentStorefrontDataSource } from "@/data/development/development-storefront-data-source";

// One composition point selects the current adapter. A future adapter can
// replace this binding without coupling the storefront feature to a provider.
const storefrontDataSource: StorefrontDataSource =
  new DevelopmentStorefrontDataSource();

export async function loadStorefrontHome() {
  // Public branch labels come only from explicit generic fixtures. Internal
  // administrative branch names, addresses, contacts and hours have no public
  // display authorization flag and must never be projected to customer routes.
  return await getStorefrontHome(storefrontDataSource);
}

export async function loadStorefrontProduct(id: string) {
  return await getStorefrontProduct(storefrontDataSource, id);
}

export async function loadStorefrontBranchCatalogue(branchId: string) {
  return await getStorefrontBranchCatalogue(storefrontDataSource, branchId);
}
