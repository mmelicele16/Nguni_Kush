import { StorefrontExperience } from "@/features/storefront/components/storefront-experience";
import { loadStorefrontBranchCatalogue, loadStorefrontHome } from "@/server/storefront";
import { connection } from "next/server";

export default async function Home() {
  await connection();
  const data = await loadStorefrontHome();
  const branchCatalogues = Object.fromEntries(
    await Promise.all(
      data.branches.map(async ({ id }) => [id, await loadStorefrontBranchCatalogue(id)] as const),
    ),
  );

  return <StorefrontExperience data={data} branchCatalogues={branchCatalogues} />;
}
