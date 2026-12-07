"use client";

import { useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AccountDialogButton } from "@/components/account-dialog-button";
import { AppIcon } from "@/components/app-icon";
import { BrandMark } from "@/components/brand-mark";
import { HeroCarousel } from "@/features/hero-carousel/components/hero-carousel";
import type { HeroCarouselSlide } from "@/features/hero-carousel/domain/models";
import type { BranchCatalogue, StorefrontHomeData } from "../domain/models";
import { useBranchContext } from "../application/branch-context";
import type { DemoCatalogueCategory, DemoCatalogueProduct } from "@/features/demo-catalogue/domain/models";

interface StorefrontExperienceProps {
  data: StorefrontHomeData;
  branchCatalogues: Readonly<Record<string, BranchCatalogue | null>>;
  heroSlides?: readonly HeroCarouselSlide[];
  localCarouselPreview?: boolean;
  demoProducts?: readonly DemoCatalogueProduct[];
  demoCategories?: readonly DemoCatalogueCategory[];
}

export function StorefrontExperience({ data, branchCatalogues, demoProducts = [], demoCategories = [], heroSlides = [], localCarouselPreview = false }: StorefrontExperienceProps) {
  const router = useRouter();
  const { selectedBranchId, selectBranch } = useBranchContext(data.branches);
  const [selectedCategoryId, setSelectedCategoryId] = useState("all");
  const branchDialog = useRef<HTMLDialogElement>(null);
  const selectedBranch = data.branches.find((branch) => branch.id === selectedBranchId);
  const visibleProducts = useMemo(() => demoProducts
    .filter((product) => selectedCategoryId === "all" || product.categoryId === selectedCategoryId)
    .filter((product) => !selectedBranchId || product.branchIds.includes(selectedBranchId))
    .slice(0, 4), [demoProducts, selectedCategoryId, selectedBranchId]);
  const selectedCatalogue = selectedBranchId ? branchCatalogues[selectedBranchId] : null;

  function openBranchPicker() {
    const dialog = branchDialog.current;
    if (!dialog) return;
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
  }
  function closeBranchPicker() {
    const dialog = branchDialog.current;
    if (!dialog) return;
    if (typeof dialog.close === "function") dialog.close();
    else dialog.removeAttribute("open");
  }
  function chooseBranch(branchId: string) {
    const branch = data.branches.find((item) => item.id === branchId);
    if (!branch) return;
    selectBranch(branchId);
    closeBranchPicker();
    router.push(`/branches/${encodeURIComponent(branch.id)}`);
  }

  return <div className="storefront-shell customer-app customer-shell" id="top">
    <a className="skip-link" href="#main-content">Skip to content</a>
    <header className="customer-topbar">
      <div className="customer-topbar__inner">
        <BrandMark className="site-wordmark" href="/" />
        <nav className="customer-primary-nav" aria-label="Customer navigation">
          <Link href="/" aria-current="page">Home</Link><Link href="/merchandise">Explore</Link><Link href="/branches">Branches</Link><Link href="/account">Account</Link>
        </nav>
        <div className="customer-topbar__actions"><Link className="customer-signin-entry" href="/sign-in">Sign in</Link><AccountDialogButton /></div>
      </div>
      <div className="customer-branch-context-row"><button type="button" className="customer-branch-context" onClick={openBranchPicker} aria-haspopup="dialog" aria-label="Choose a preview branch"><span className="customer-branch-context__icon"><AppIcon name="branch" /></span><span><small>Preview branch</small><strong>{selectedBranch?.displayName ?? "Choose a branch"}</strong></span><AppIcon name="arrow" className="customer-branch-context__arrow" /></button><span className="customer-preview-note"><span aria-hidden="true" />Development preview · not operational</span></div>
    </header>

    <main id="main-content" className="customer-main customer-home">
      <section className="customer-editorial-hero" aria-labelledby="customer-hero-title">
        <div className="customer-editorial-hero__copy"><p className="eyebrow">NGUNI_KUSH · LOCAL CONCEPT</p><h1 id="customer-hero-title">One name.<br /><em>Four local shops.</em></h1><p>A shared digital home for four independently operated branches. Choose a shop to explore its place in the Nguni_Kush experience.</p><div className="customer-editorial-hero__actions"><button type="button" className="button-primary" onClick={openBranchPicker}>Choose your branch <AppIcon name="arrow" /></button><Link className="button-secondary" href="/merchandise">Explore demo goods</Link></div><span className="customer-editorial-hero__note">Branch identities are development placeholders.</span></div>
        <figure className="customer-editorial-hero__image"><Image src="/development-fixtures/store-interior-reference.jpg" alt="Illustrative botanical retail interior used as a visual reference, not a Nguni_Kush branch" fill priority sizes="(max-width: 760px) 100vw, 56vw" /><figcaption>Retail atmosphere · illustrative reference, not a verified location</figcaption></figure>
      </section>

      <section className="customer-branch-panel" id="branches" aria-labelledby="branch-heading">
        <div className="customer-section-heading"><div><p className="eyebrow">Four independent branches</p><h2 id="branch-heading">Choose where to begin</h2></div><Link href="/branches">View all branches <AppIcon name="arrow" /></Link></div>
        <div className="customer-branch-grid">{data.branches.map((branch,index)=><article className={`customer-branch-card${branch.id===selectedBranchId?" is-selected":""}`} key={branch.id}><span className="customer-branch-card__number">0{index+1}</span><span className="customer-branch-card__icon"><AppIcon name="building" /></span><p className="eyebrow">Development placeholder</p><h3>{branch.displayName}</h3><p>Location and public details to be confirmed.</p><button type="button" onClick={()=>chooseBranch(branch.id)}>{branch.id===selectedBranchId?"Selected · view branch":"Explore branch"}<AppIcon name="arrow" /></button></article>)}</div>
        <div className="customer-branch-select-card"><div className="customer-branch-select-card__icon"><AppIcon name="branch" /></div><div><small>Current preview context</small><strong>{selectedBranch?.displayName ?? "Choose a branch to get started"}</strong><p>{selectedBranch ? "This selection is for local preview only." : "No branch selected yet."}</p></div><button type="button" className="button--outline" onClick={openBranchPicker}>{selectedBranch ? "Change branch" : "Choose branch"}<AppIcon name="arrow" /></button></div>
        {selectedBranch ? <div className="customer-branch-catalogue" role="status"><div><strong>{selectedBranch.displayName}</strong><span>Public catalogue preview</span></div>{!selectedCatalogue ? <p>Catalogue preview is unavailable for this placeholder.</p> : selectedCatalogue.listings.length ? <p>Listings are awaiting verified public information.</p> : <p>No approved public listings are configured for this development branch.</p>}<Link href={`/branches/${encodeURIComponent(selectedBranch.id)}`}>View branch information <AppIcon name="arrow" /></Link></div> : null}
      </section>

      <section className="customer-studies" id="explore" aria-labelledby="explore-heading">
        <div className="customer-section-heading"><div><p className="eyebrow">A local demonstration collection</p><h2 id="explore-heading">Everyday goods, considered.</h2></div><Link href="/merchandise">Explore all 40 demo items <AppIcon name="arrow" /></Link></div>
        <div className="category-nav" role="group" aria-label="Filter demonstration merchandise"><button type="button" aria-pressed={selectedCategoryId === "all"} onClick={() => setSelectedCategoryId("all")}>All goods</button>{demoCategories.map((category) => <button type="button" key={category.id} aria-pressed={selectedCategoryId === category.id} onClick={() => setSelectedCategoryId(category.id)}>{category.name}</button>)}</div>
        <p className="sr-only" role="status" aria-live="polite">{visibleProducts.length === 0 ? "No demonstration goods in this category or branch." : `Showing ${visibleProducts.length} demonstration goods.`}</p>
        {visibleProducts.length ? <div className="product-grid">{visibleProducts.map((product) => <Link className="product-card" key={product.id} href={`/merchandise/${product.id}${selectedBranchId?`?branchId=${encodeURIComponent(selectedBranchId)}`:""}`}><span className="product-card__art"><Image className="product-card__image" src={product.image} alt={product.alt} fill loading="lazy" sizes="(max-width: 700px) 44vw, (max-width: 1100px) 30vw, 23vw" /><span className="product-card__art-label">Synthetic merchandise · demo only</span></span><span className="product-card__content"><span className="product-card__category">{product.category} · local fixture</span><span className="product-card__title">{product.name}</span><span className="product-card__description">{product.description}</span><span className="product-card__detail-link">View demonstration item <AppIcon name="arrow" /></span></span></Link>)}</div> : <div className="customer-empty-state" role="status"><h4>No demo goods in this view</h4><p>Choose another category or clear the branch selection.</p><button type="button" className="button-secondary" onClick={() => setSelectedCategoryId("all")}>Show all goods</button></div>}
      </section>

      {heroSlides.length ? <section className="customer-story-section" aria-label="Nguni_Kush information"><div className="customer-section-heading"><div><p className="eyebrow">The Nguni_Kush concept</p><h2>Made to bring four shops together.</h2></div></div><HeroCarousel slides={heroSlides} localPreview={localCarouselPreview} headingLevel={2} /></section> : null}
      <section className="customer-boundary" aria-label="Development preview notice"><AppIcon name="shield" /><div><strong>Development preview only</strong><p>Purchases, payments, order acceptance, fulfilment and commercial advertising remain disabled.</p></div></section>
    </main>

    <footer className="customer-footer"><BrandMark className="site-wordmark site-wordmark--footer" href="/" /><span>Local development preview · branch placeholders · reference imagery</span><nav aria-label="Information"><Link href="/about">About</Link><Link href="/contact">Contact</Link><Link href="/faq">FAQ</Link><Link href="/privacy">Privacy</Link><Link href="/accessibility">Accessibility</Link></nav></footer>
    <nav className="customer-mobile-tabs" aria-label="Customer navigation"><Link href="/" aria-current="page"><AppIcon name="home" /><span>Home</span></Link><Link href="/merchandise"><AppIcon name="image" /><span>Explore</span></Link><Link href="/branches"><AppIcon name="branch" /><span>Branches</span></Link><Link href="/account"><AppIcon name="people" /><span>Account</span></Link></nav>
    <dialog className="branch-sheet" ref={branchDialog} aria-labelledby="branch-sheet-title" onClick={(event) => { if (event.target === branchDialog.current) closeBranchPicker(); }}><div className="branch-sheet__handle" aria-hidden="true" /><div className="branch-sheet__header"><div><p className="eyebrow">Local preview</p><h2 id="branch-sheet-title">Choose a branch</h2></div><button type="button" className="icon-button" aria-label="Close branch selection" onClick={closeBranchPicker}><AppIcon name="close" /></button></div><p className="branch-sheet__intro">Generic development placeholders only. Selection opens branch information and does not confirm availability.</p><div className="branch-sheet__options">{data.branches.map((branch, index) => <button type="button" key={branch.id} aria-pressed={branch.id === selectedBranchId} onClick={() => chooseBranch(branch.id)}><span className="branch-sheet__number">0{index + 1}</span><span><strong>{branch.displayName}</strong><small>Development placeholder · view information</small></span><AppIcon name={branch.id === selectedBranchId ? "check" : "arrow"} /></button>)}</div></dialog>
  </div>;
}
