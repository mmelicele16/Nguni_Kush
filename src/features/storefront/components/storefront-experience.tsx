"use client";

import { useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AccountDialogButton } from "../../../components/account-dialog-button";
import { AppIcon } from "../../../components/app-icon";
import { BrandMark } from "../../../components/brand-mark";
import { StorefrontProductDialog } from "./storefront-product-dialog";
import type { BranchCatalogue, StorefrontHomeData } from "../domain/models";
import { useBranchContext } from "../application/branch-context";

interface StorefrontExperienceProps {
  data: StorefrontHomeData;
  branchCatalogues: Readonly<Record<string, BranchCatalogue | null>>;
}

export function StorefrontExperience({ data, branchCatalogues }: StorefrontExperienceProps) {
  const { selectedBranchId, selectBranch } = useBranchContext(data.branches);
  const [selectedCategoryId, setSelectedCategoryId] = useState("all");
  const [activeProductId, setActiveProductId] = useState<string | null>(null);
  const branchDialog = useRef<HTMLDialogElement>(null);
  const selectedBranch = data.branches.find((branch) => branch.id === selectedBranchId);
  const visibleProducts = useMemo(() => selectedCategoryId === "all"
    ? data.featuredProducts
    : data.featuredProducts.filter((product) => product.categoryId === selectedCategoryId),
  [data.featuredProducts, selectedCategoryId]);
  const activeProduct = data.featuredProducts.find((product) => product.id === activeProductId);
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
    selectBranch(branchId);
    closeBranchPicker();
  }

  return (
    <div className="storefront-shell customer-app" id="top">
      <a className="skip-link" href="#main-content">Skip to content</a>

      <header className="customer-header">
        <div className="customer-header__inner">
          <BrandMark className="site-wordmark" href="#top" />
          <nav className="customer-nav" aria-label="Customer navigation">
            <Link href="/" aria-current="page">Home</Link>
            <a href="#featured">Explore</a>
            <Link href="/branches">Branches</Link>
            <Link href="/about">About</Link>
          </nav>
          <div className="customer-header__actions">
            <Link className="customer-signin-entry" href="/sign-in">Sign in</Link>
            <AccountDialogButton />
          </div>
        </div>
        <div className="customer-context-bar">
          <button className="customer-branch-context" type="button" onClick={openBranchPicker} aria-haspopup="dialog">
            <span className="customer-branch-context__icon"><AppIcon name="branch" /></span>
            <span><small>Your preview branch</small><strong>{selectedBranch?.displayName ?? "Choose a branch"}</strong></span>
            <AppIcon name="arrow" className="customer-branch-context__arrow" />
          </button>
          <span className="customer-preview-note"><span aria-hidden="true" />Development preview · not operational</span>
        </div>
      </header>

      <main id="main-content" className="customer-main">
        <section className="customer-hero" id="discover" aria-labelledby="hero-heading">
          <div className="customer-hero__copy">
            <p className="eyebrow">Nguni_Kush · local preview</p>
            <h1 id="hero-heading">Nguni_Kush, <em>in focus.</em></h1>
            <p>Explore supplied visual references. Branch and catalogue details are placeholders; no commercial workflows are active.</p>
            <button className="button button--dark" type="button" onClick={openBranchPicker}>
              {selectedBranch ? "Change preview branch" : "Choose a preview branch"}<AppIcon name="arrow" />
            </button>
          </div>
          <figure className="customer-hero__image">
            <Image src="/development-fixtures/illustrative-product-02.webp" alt="Client-supplied Nguni_Kush apparel and packaging concept board; details are unverified." fill loading="eager" sizes="(max-width: 760px) 100vw, 55vw" />
            <figcaption><span>01 / Visual reference</span><span>Client concept · details unverified</span></figcaption>
          </figure>
          <div className="customer-hero__signature" aria-hidden="true"><span>NG</span><span>Rooted in place<br />Shaped by culture</span></div>
        </section>

        <section className="customer-branch-section" id="branches" aria-labelledby="branch-heading">
          <div className="customer-section-heading">
            <div><p className="eyebrow">Branch context</p><h2 id="branch-heading">Start with a local preview</h2></div>
            <p>Four generic development branches. No real locations or availability are represented.</p>
          </div>
          <div className="branch-picker-card">
            <div className="branch-picker-card__icon"><AppIcon name="building" /></div>
            <div className="branch-picker-card__copy"><small>Selected branch</small><strong>{selectedBranch?.displayName ?? "No branch selected"}</strong><p>{selectedBranch ? "Preview context only · no branch availability connected" : "Choose a placeholder to set your preview context"}</p></div>
            <button type="button" className="button button--outline" onClick={openBranchPicker}>{selectedBranch ? "Change branch" : "Select branch"}<AppIcon name="arrow" /></button>
          </div>
          <section className="branch-catalogue" aria-labelledby="catalogue-heading">
            <div className="branch-catalogue__heading"><div><p className="eyebrow">Branch catalogue</p><h3 id="catalogue-heading">{selectedBranch?.displayName ?? "Preview listings"}</h3></div><span className="catalogue-state"><span aria-hidden="true" />Not operational</span></div>
            {!selectedBranch ? <div className="customer-empty-state" role="status"><span className="customer-empty-state__symbol"><AppIcon name="branch" /></span><div><h4>Choose a branch to see its preview</h4><p>Only a selected branch&apos;s public preview state can appear here. Branch records are generic development placeholders.</p></div></div> : selectedCatalogue === null || selectedCatalogue === undefined ? <div className="customer-empty-state" role="status"><span className="customer-empty-state__symbol"><AppIcon name="grid" /></span><div><h4>Catalogue preview unavailable</h4><p>This development branch has no catalogue data.</p></div></div> : selectedCatalogue.listings.length === 0 ? <div className="customer-empty-state" role="status"><span className="customer-empty-state__symbol"><AppIcon name="grid" /></span><div><h4>No branch listings supplied</h4><p>This placeholder has no listings. The concept images below are separate references and do not indicate availability.</p></div></div> : <div className="customer-empty-state" role="status"><h4>Catalogue entries are not displayed</h4><p>Listing presentation awaits verified catalogue data.</p></div>}
          </section>
        </section>

        <section className="customer-studies" id="featured" aria-labelledby="featured-heading">
          <div className="customer-section-heading customer-section-heading--studies"><div><p className="eyebrow">Client-supplied concepts</p><h2 id="featured-heading">Brand studies</h2></div><p>Visual references only · not published products or commercial advertising.</p></div>
          <div className="category-nav" role="group" aria-label="Filter illustrative categories">
            <button type="button" aria-pressed={selectedCategoryId === "all"} onClick={() => setSelectedCategoryId("all")}>All studies</button>
            {data.categories.map((category) => <button type="button" key={category.id} aria-pressed={selectedCategoryId === category.id} onClick={() => setSelectedCategoryId(category.id)}>{category.label}</button>)}
          </div>
          <p className="sr-only" role="status" aria-live="polite">{visibleProducts.length === 0 ? "No illustrative studies in this category." : `Showing ${visibleProducts.length} illustrative studies.`}</p>
          {visibleProducts.length ? <div className="product-grid">{visibleProducts.map((product, index) => <article className="product-card" key={product.id}>
            <button className="product-card__open" type="button" onClick={() => setActiveProductId(product.id)} aria-haspopup="dialog" aria-label={`View design study ${product.name}`}>
              <span className="product-card__art"><Image className="product-card__image" src={product.image.src} alt={product.image.alt} fill loading="lazy" sizes="(max-width: 700px) 84vw, (max-width: 1100px) 45vw, 29vw" /><span className="product-card__art-label">{product.image.disclosure}</span><span className="product-card__index">0{index + 1}</span></span>
              <span className="product-card__content"><span className="product-card__category">{product.categoryLabel} · design study</span><span className="product-card__title">{product.name}</span><span className="product-card__description">{product.description}</span><span className="product-card__detail-link">View visual reference <AppIcon name="arrow" /></span></span>
            </button>
          </article>)}</div> : <div className="customer-empty-state" role="status"><div><h4>No studies in this category</h4><p>Choose another category to see the local design references.</p></div></div>}
        </section>

        <section className="customer-boundary" aria-labelledby="notice-heading"><span className="customer-boundary__icon"><AppIcon name="shield" /></span><div><p className="eyebrow">Local preview boundary</p><h2 id="notice-heading">This experience is not operational.</h2><p>There are no purchases, payments, order acceptance, delivery, collection or commercial advertising. Regulated capabilities remain disabled.</p></div><span className="customer-boundary__tag">Preview only</span></section>
      </main>

      <footer className="customer-footer"><div><BrandMark className="site-wordmark site-wordmark--footer" href="#top" /><p>Local development preview · placeholder branch context · concept images unverified</p></div><nav className="customer-footer__links" aria-label="Information"><Link href="/about">About</Link><Link href="/branches">Branches</Link><Link href="/contact">Contact</Link><Link href="/faq">FAQ</Link><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link><Link href="/accessibility">Accessibility</Link></nav></footer>

      <nav className="customer-mobile-tabs" aria-label="Customer shortcuts">
        <Link href="/" aria-current="page"><AppIcon name="home" /><span>Home</span></Link>
        <a href="#featured"><AppIcon name="image" /><span>Explore</span></a>
        <Link href="/branches"><AppIcon name="branch" /><span>Branches</span></Link>
        <Link href="/account"><AppIcon name="people" /><span>Account</span></Link>
      </nav>

      <dialog className="branch-sheet" ref={branchDialog} aria-labelledby="branch-sheet-title" onClick={(event) => { if (event.target === branchDialog.current) closeBranchPicker(); }}>
        <div className="branch-sheet__handle" aria-hidden="true" /><div className="branch-sheet__header"><div><p className="eyebrow">Local preview</p><h2 id="branch-sheet-title">Choose a branch</h2></div><button type="button" className="icon-button" aria-label="Close branch selection" onClick={closeBranchPicker}><AppIcon name="close" /></button></div>
        <p className="branch-sheet__intro">Generic development placeholders only. Selection sets preview context; it does not confirm availability.</p>
        <div className="branch-sheet__options">{data.branches.map((branch, index) => <button type="button" key={branch.id} aria-pressed={branch.id === selectedBranchId} onClick={() => chooseBranch(branch.id)}><span className="branch-sheet__number">0{index + 1}</span><span><strong>{branch.displayName}</strong><small>Development placeholder</small></span><AppIcon name={branch.id === selectedBranchId ? "check" : "arrow"} /></button>)}</div>
      </dialog>

      {activeProduct ? <StorefrontProductDialog product={activeProduct} onClose={() => setActiveProductId(null)} /> : null}
    </div>
  );
}
