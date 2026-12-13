import { Suspense } from "react";
import { StorefrontExperience } from "@/features/storefront/components/storefront-experience";
import { loadStorefrontBranchCatalogue, loadStorefrontHome } from "@/server/storefront";
import { loadHomeHeroSlides } from "@/server/hero-carousel";
import { getDemoCatalogueDataSource } from "@/server/demo-catalogue";
import { connection } from "next/server";

async function HomeContent() {
  await connection();
  const data = await loadStorefrontHome();
  const carousel = await loadHomeHeroSlides();
  const catalogue = await getDemoCatalogueDataSource().list();
  const branchCatalogues = Object.fromEntries(
    await Promise.all(
      data.branches.map(async ({ id }) => [id, await loadStorefrontBranchCatalogue(id)] as const),
    ),
  );

  return <StorefrontExperience data={data} branchCatalogues={branchCatalogues} demoProducts={catalogue.products} demoCategories={catalogue.categories} heroSlides={carousel.slides} localCarouselPreview={carousel.localPreview} />;
}

export default function Home() {
  return <Suspense fallback={<main className="customer-shell" aria-busy="true"><p role="status">Loading storefront preview…</p></main>}><HomeContent /></Suspense>;
}
