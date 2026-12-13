"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { DemoCatalogueCategory, DemoCatalogueProduct } from "../domain/models";
import { BrandMark } from "@/components/brand-mark";
import { AddToSimulation } from "@/features/local-simulation/components/simulation-client";
import { useBranchContext } from "@/features/storefront/application/branch-context";
import type { BranchOption } from "@/features/storefront/domain/models";
import { CustomerBranchPicker } from "@/features/storefront/components/customer-branch-picker";
import { formatCoins } from "@/features/demo-catalogue/domain/format-coins";
import "./demo-catalogue.css";

export function DemoCatalogue({products,categories,branches,branchId}:{products:readonly DemoCatalogueProduct[];categories:readonly DemoCatalogueCategory[];branches:readonly {id:string;displayName:string}[];branchId?:string}){
 const router=useRouter();
 const [search,setSearch]=useState("");const [category,setCategory]=useState("");const [sort,setSort]=useState("featured");
 const {selectedBranchId,selectBranch}=useBranchContext(branches);
 const hasSyncedBranchFromUrl=useRef(false);
 const activeBranchId=branchId??selectedBranchId;
 const activeBranch=branches.find((branch)=>branch.id===activeBranchId);
 const exploreHref=activeBranchId?`/merchandise?branchId=${encodeURIComponent(activeBranchId)}`:"/merchandise";
 useEffect(()=>{if(hasSyncedBranchFromUrl.current)return;hasSyncedBranchFromUrl.current=true;if(branchId&&selectedBranchId!==branchId)selectBranch(branchId);},[branchId,selectedBranchId,selectBranch]);
 const shown=useMemo(()=>products.filter(p=>(!activeBranchId||p.branchIds.includes(activeBranchId))&&(!category||p.categoryId===category)&&(!search||`${p.name} ${p.reference} ${p.category}`.toLocaleLowerCase().includes(search.toLocaleLowerCase()))).sort((a,b)=>sort==="name"?a.name.localeCompare(b.name):sort==="price-asc"?a.priceZarCents-b.priceZarCents:sort==="price-desc"?b.priceZarCents-a.priceZarCents:0),[products,activeBranchId,category,search,sort]);
 return <main className="demo-catalogue customer-shell"><header className="demo-catalogue__header"><BrandMark href="/" className="site-wordmark demo-catalogue__brand"/><nav aria-label="Customer navigation"><Link href="/">Home</Link><Link href={exploreHref} aria-current="page">Explore</Link><Link href="/branches">Branches</Link><Link href="/account">Account</Link></nav><Link className="demo-catalogue__staff" href="/sign-in">Sign in</Link></header>
  <div className="demo-catalogue__context"><span>DEVELOPMENT MERCHANDISE</span><span>{activeBranch?`Branch context · ${activeBranch.displayName}`:"All four branch placeholders"}</span><span>NOT FOR SALE</span></div>
  <section className="demo-catalogue__intro"><div><p className="demo-catalogue__eyebrow">LOCAL DEMONSTRATION COLLECTION · NOT FOR SALE</p><h1>Everyday goods,<br/><em>considered.</em></h1></div><p>Copied from the ngunikush.co.za demonstration site · Prices in coins</p></section>
  <section aria-label="Catalogue filters" className="demo-catalogue__filters"><label className="demo-catalogue__search">⌕<input aria-label="Search merchandise" placeholder="Search the collection" value={search} onChange={e=>setSearch(e.target.value)}/></label><div className="demo-catalogue__categories"><button aria-pressed={!category} onClick={()=>setCategory("")}>All items</button>{categories.map(c=><button key={c.id} aria-pressed={category===c.id} onClick={()=>setCategory(c.id)}>{c.name}</button>)}</div><label className="demo-catalogue__sort">Sort<select aria-label="Sort merchandise" value={sort} onChange={e=>setSort(e.target.value)}><option value="featured">Featured</option><option value="name">Name</option><option value="price-asc">Price: low to high</option><option value="price-desc">Price: high to low</option></select></label><div className="demo-catalogue__branch"><span>Branch</span><CustomerBranchPicker branches={branches} selectedBranchId={activeBranchId} compact onSelectionChange={(nextBranchId)=>router.push(nextBranchId?`/merchandise?branchId=${encodeURIComponent(nextBranchId)}`:"/merchandise")}/></div></section>
  <div className="demo-catalogue__count" role="status">{shown.length} synthetic {shown.length===1?"item":"items"}</div>
  {shown.length?<div className="demo-catalogue__grid">{shown.map((p,i)=><Link className="demo-product-card" key={p.id} href={`/merchandise/${p.id}${activeBranchId?`?branchId=${encodeURIComponent(activeBranchId)}`:""}`}><span className="demo-product-card__image"><Image src={p.image} alt={p.alt} fill sizes="(max-width:640px) 46vw,(max-width:1000px) 30vw,22vw" loading={i===0?"eager":"lazy"} fetchPriority={i===0?"high":"auto"}/></span><span className="demo-product-card__meta"><span>{p.category}</span><strong>{p.name}</strong><span className="demo-product-card__reference">DEMO · {p.reference}</span><span className="demo-product-card__price">{formatCoins(p.priceZarCents)} <small>synthetic</small></span></span></Link>)}</div>:<div className="demo-catalogue__empty"><strong>No items match those filters</strong><p>Clear the search or choose a different category.</p><button onClick={()=>{setCategory("");setSearch("")}}>Clear filters</button></div>}
  <footer className="demo-catalogue__footer">Local development fixtures · no purchases, payments, order acceptance or fulfilment · prices are demonstration coins, not client pricing, and no rand conversion is defined.</footer>
 </main>
}

export function DemoProductDetail({product,branchName,branchId,branches,simulationAvailable}:{product:DemoCatalogueProduct;branchName:string;branchId?:string;branches:readonly BranchOption[];simulationAvailable:boolean}){
 const router=useRouter();
 const [activeImage,setActiveImage]=useState(product.gallery[0]??{src:product.image,alt:product.alt});
 const {selectedBranchId:storedBranchId}=useBranchContext(branches);
 const activeBranchId=branchId??storedBranchId;
 const exploreHref=activeBranchId?`/merchandise?branchId=${encodeURIComponent(activeBranchId)}`:"/merchandise";
 return <main className="demo-catalogue demo-detail customer-shell"><header className="demo-catalogue__header"><BrandMark href="/" className="site-wordmark demo-catalogue__brand"/><nav aria-label="Customer navigation"><Link href="/">Home</Link><Link href={exploreHref}>Explore</Link><Link href="/branches">Branches</Link><Link href="/account">Account</Link></nav><Link className="demo-catalogue__staff" href="/sign-in">Sign in</Link></header>
  <div className="demo-catalogue__context"><Link href={exploreHref}>← Collection</Link><CustomerBranchPicker branches={branches} selectedBranchId={activeBranchId} compact onSelectionChange={(nextBranchId)=>router.push(nextBranchId?`/merchandise?branchId=${encodeURIComponent(nextBranchId)}`:"/merchandise")}/><span>SYNTHETIC FIXTURE</span></div>
  <section className="demo-detail__layout"><div className="demo-detail__media"><div className="demo-detail__image"><Image src={activeImage.src} alt={activeImage.alt} fill sizes="(max-width:760px) 100vw,55vw" preload/></div><p className="demo-detail__asset-note">Concept image from ngunikush.co.za · Internal review: {product.internalReviewStatus.replaceAll("_"," ")}</p><div className="demo-detail__gallery" aria-label="Illustration gallery">{product.gallery.map((image,index)=><button type="button" key={image.src} aria-pressed={activeImage.src===image.src} aria-label={`View illustration ${index+1}`} onClick={()=>setActiveImage(image)}><Image src={image.src} alt="" fill sizes="78px"/></button>)}</div></div><div className="demo-detail__info"><p className="demo-catalogue__eyebrow">{product.category} · {product.reference}</p><h1>{product.name}</h1><p>{product.description}</p><strong className="demo-detail__price">{formatCoins(product.priceZarCents)} <small>synthetic demo value</small></strong><div className="demo-detail__attributes"><h2>Illustrative attributes</h2>{Object.entries(product.attributes).filter(([key])=>key!=="fixture").map(([key,value])=><p key={key}><span>{key}</span><strong>{String(value)}</strong></p>)}</div><div className="demo-detail__branches"><h2>Branch association</h2><p>{branchName} · associated with {product.branchIds.length} development placeholders</p></div>{simulationAvailable ? <AddToSimulation product={product} branchId={branchId}/> : null}<aside>Local synthetic preview · no verified stock or commercial offer.</aside></div></section>
 </main>
}
