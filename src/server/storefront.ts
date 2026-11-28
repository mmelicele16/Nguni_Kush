import {
  getStorefrontHome,
  getStorefrontProduct,
  getStorefrontBranchCatalogue,
} from "@/features/storefront/application/storefront-data-source";
import type { StorefrontDataSource } from "@/features/storefront/application/storefront-data-source";
import { DevelopmentStorefrontDataSource } from "@/data/development/development-storefront-data-source";
import { getManagementDataSource } from "@/server/management";

// One composition point selects the current adapter. A future adapter can
// replace this binding without coupling the storefront feature to a provider.
const storefrontDataSource: StorefrontDataSource =
  new DevelopmentStorefrontDataSource();

export function loadStorefrontHome() {
  return Promise.all([getStorefrontHome(storefrontDataSource), getManagementDataSource().listBranches()])
    .then(([home, branches]) => ({ ...home, branches: branches.map(({ id, displayName }) => ({ id, displayName })) }));
}

export function loadStorefrontProduct(id: string) {
  return getStorefrontProduct(storefrontDataSource, id);
}

export function loadStorefrontBranchCatalogue(branchId: string) {
  return getStorefrontBranchCatalogue(storefrontDataSource, branchId);
}
