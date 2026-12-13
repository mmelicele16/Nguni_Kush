import { Suspense } from "react";
import { StorefrontExperience } from "@/features/storefront/components/storefront-experience";
import { loadStorefrontHome } from "@/server/storefront";
import { loadHomeHeroSlides } from "@/server/hero-carousel";
import { getDemoCatalogueDataSource } from "@/server/demo-catalogue";
import { connection } from "next/server";
import { Besley } from "next/font/google";

// Headline face for the home page; close to the lettering in the logo.
const besley = Besley({ subsets: ["latin"], weight: ["700"], variable: "--font-besley", display: "swap" });

async function HomeContent() {
  await connection();
  const data = await loadStorefrontHome();
  const carousel = await loadHomeHeroSlides();
  const catalogue = await getDemoCatalogueDataSource().list();

  return <StorefrontExperience data={data} demoProducts={catalogue.products} demoCategories={catalogue.categories} heroSlides={carousel.slides} localCarouselPreview={carousel.localPreview} />;
}

export default function Home() {
  return <div className={besley.variable}><Suspense fallback={<main className="customer-shell" aria-busy="true"><p role="status">Loading storefront preview…</p></main>}><HomeContent /></Suspense></div>;
}
