"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AccountDialogButton } from "@/components/account-dialog-button";
import { AppIcon } from "@/components/app-icon";
import { BrandMark } from "@/components/brand-mark";
import { HeroCarousel } from "@/features/hero-carousel/components/hero-carousel";
import type { HeroCarouselSlide } from "@/features/hero-carousel/domain/models";
import type { StorefrontHomeData } from "../domain/models";
import { getStoredBranchId, useBranchContext } from "../application/branch-context";
import type { DemoCatalogueCategory, DemoCatalogueProduct } from "@/features/demo-catalogue/domain/models";

interface StorefrontExperienceProps {
  data: StorefrontHomeData;
  heroSlides?: readonly HeroCarouselSlide[];
  localCarouselPreview?: boolean;
  demoProducts?: readonly DemoCatalogueProduct[];
  demoCategories?: readonly DemoCatalogueCategory[];
}

export function StorefrontExperience({ data, demoProducts = [], demoCategories = [], heroSlides = [], localCarouselPreview = false }: StorefrontExperienceProps) {
  const router = useRouter();
  const { selectedBranchId, selectBranch, clearBranch } = useBranchContext(data.branches);
  const [selectedCategoryId, setSelectedCategoryId] = useState("all");
  const selectedBranch = data.branches.find((branch) => branch.id === selectedBranchId);
  const merchandiseHref = selectedBranchId ? `/merchandise?branchId=${encodeURIComponent(selectedBranchId)}` : "/merchandise";
  const visibleProducts = useMemo(() => demoProducts
    .filter((product) => selectedCategoryId === "all" || product.categoryId === selectedCategoryId)
    .filter((product) => !selectedBranchId || product.branchIds.includes(selectedBranchId))
    .slice(0, 4), [demoProducts, selectedCategoryId, selectedBranchId]);

  function getCurrentBranchId() {
    return getStoredBranchId(data.branches) ?? selectedBranchId;
  }

  function preserveBranchForMerchandise(event: { preventDefault: () => void }) {
    const latestBranchId = getCurrentBranchId();
    const latestHref = latestBranchId ? `/merchandise?branchId=${encodeURIComponent(latestBranchId)}` : "/merchandise";
    if (latestHref !== merchandiseHref) {
      event.preventDefault();
      router.push(latestHref);
    }
  }

  function openProductInCurrentBranch(event: { preventDefault: () => void }, product: DemoCatalogueProduct) {
    const latestBranchId = getCurrentBranchId();
    if (latestBranchId && !product.branchIds.includes(latestBranchId)) {
      event.preventDefault();
      router.push(`/merchandise?branchId=${encodeURIComponent(latestBranchId)}`);
      return;
    }
    const latestHref = `/merchandise/${product.id}${latestBranchId ? `?branchId=${encodeURIComponent(latestBranchId)}` : ""}`;
    const renderedHref = `/merchandise/${product.id}${selectedBranchId ? `?branchId=${encodeURIComponent(selectedBranchId)}` : ""}`;
    if (latestHref !== renderedHref) {
      event.preventDefault();
      router.push(latestHref);
    }
  }

  // Choosing only records the preference. Leaving the page is a separate link,
  // so arrowing through the options with a keyboard never navigates.
  function chooseBranch(branchId: string) {
    if (branchId) selectBranch(branchId);
    else clearBranch();
  }

  return <div className="storefront-shell customer-app customer-shell home-page" id="top">
    <a className="skip-link" href="#main-content">Skip to content</a>
    <p className="home-notice">Demonstration site. No real orders, payments or deliveries.</p>
    <header className="customer-topbar">
      <div className="customer-topbar__inner">
        <BrandMark className="site-wordmark" href="/" />
        <nav className="customer-primary-nav" aria-label="Customer navigation">
          <Link href="/" aria-current="page">Home</Link><Link href={merchandiseHref} onNavigate={preserveBranchForMerchandise}>Explore</Link><Link href="/branches">Branches</Link><Link href="/account">Account</Link>
        </nav>
        <div className="customer-topbar__actions"><Link className="customer-signin-entry" href="/sign-in">Sign in</Link><AccountDialogButton /></div>
      </div>
    </header>

    <main id="main-content" className="home-main">
      <figure className="home-photo">
        <div className="home-photo__frame"><Image src="/development-fixtures/store-interior-reference.jpg" alt="Illustrative botanical retail interior used as a visual reference, not a Nguni_Kush branch" fill preload sizes="100vw" /></div>
        <figcaption className="home-wrap">Reference photo, not a Nguni Kush shop.</figcaption>
      </figure>

      <section className="home-intro home-wrap" id="branches" aria-labelledby="home-title">
        <h1 id="home-title">Four shops.<br />One Nguni Kush.</h1>
        <p>Pick your branch to see what it carries.</p>
        <div className="home-branch">
          <label htmlFor="home-branch-select">Your branch</label>
          <select id="home-branch-select" value={selectedBranch?.id ?? ""} onChange={(event) => chooseBranch(event.target.value)}>
            <option value="">Choose a branch</option>
            {data.branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.displayName}</option>)}
          </select>
          {selectedBranch ? <Link href={`/branches/${encodeURIComponent(selectedBranch.id)}`}>View {selectedBranch.displayName} <AppIcon name="arrow" /></Link> : null}
        </div>
      </section>

      <div className="home-band" aria-hidden="true">
        <svg width="100%" height="26" focusable="false">
          <defs><pattern id="home-band-pattern" width="36" height="26" patternUnits="userSpaceOnUse"><path className="home-band__olive" d="M0 24L14 2L28 24Z" /><path className="home-band__clay" d="M18 2H46L32 24ZM-18 2H10L-4 24Z" /><path className="home-band__paper" d="M10 19L14 13L18 19ZM28 7H36L32 13Z" /></pattern></defs>
          <rect width="100%" height="26" fill="url(#home-band-pattern)" />
        </svg>
      </div>

      <section className="home-goods home-wrap" id="explore" aria-labelledby="explore-heading">
        <div className="home-goods__heading">
          <div><h2 id="explore-heading">In the shop</h2><p>Demonstration items, not real stock.</p></div>
          <div className="home-filters">
            <div role="group" aria-label="Filter demonstration merchandise"><button type="button" aria-pressed={selectedCategoryId === "all"} onClick={() => setSelectedCategoryId("all")}>All goods</button>{demoCategories.map((category) => <button type="button" key={category.id} aria-pressed={selectedCategoryId === category.id} onClick={() => setSelectedCategoryId(category.id)}>{category.name}</button>)}</div>
            <Link href={merchandiseHref} onNavigate={preserveBranchForMerchandise}>{demoProducts.length ? `All ${demoProducts.length} items` : "All items"}</Link>
          </div>
        </div>
        <p className="sr-only" role="status" aria-live="polite">{visibleProducts.length === 0 ? "No demonstration goods in this category or branch." : `Showing ${visibleProducts.length} demonstration goods.`}</p>
        {visibleProducts.length ? <div className="home-grid">{visibleProducts.map((product) => <Link className="home-product" key={product.id} href={`/merchandise/${product.id}${selectedBranchId ? `?branchId=${encodeURIComponent(selectedBranchId)}` : ""}`} onNavigate={(event) => openProductInCurrentBranch(event, product)}><span className="home-product__art"><Image src={product.image} alt={product.alt} fill loading="lazy" sizes="(max-width: 47rem) 46vw, 18rem" /></span><strong>{product.name}</strong><span>{product.category}</span></Link>)}</div> : <div className="customer-empty-state" role="status"><h3>No demo goods in this view</h3><p>Choose another category or branch to keep browsing.</p></div>}
      </section>

      {heroSlides.length ? <section className="home-story customer-story-section home-wrap" aria-label="Nguni_Kush information"><h2>About Nguni Kush</h2><HeroCarousel slides={heroSlides} localPreview={localCarouselPreview} headingLevel={2} /></section> : null}
    </main>

    <footer className="customer-footer home-footer"><strong>Nguni Kush</strong><nav aria-label="Information"><Link href="/about">About</Link><Link href="/contact">Contact</Link><Link href="/faq">FAQ</Link><Link href="/privacy">Privacy</Link><Link href="/accessibility">Accessibility</Link></nav></footer>
    <nav className="customer-mobile-tabs" aria-label="Customer navigation"><Link href="/" aria-current="page"><AppIcon name="home" /><span>Home</span></Link><Link href={merchandiseHref} onNavigate={preserveBranchForMerchandise}><AppIcon name="image" /><span>Explore</span></Link><Link href="/branches"><AppIcon name="branch" /><span>Branches</span></Link><Link href="/account"><AppIcon name="people" /><span>Account</span></Link></nav>
  </div>;
}
