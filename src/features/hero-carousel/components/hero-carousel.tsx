"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState, type KeyboardEvent, type TouchEvent } from "react";
import type { HeroCarouselDestination, HeroCarouselSlide } from "@/features/hero-carousel/domain/models";

const destinationHref: Record<Exclude<HeroCarouselDestination,"none">,string> = {
  branches:"/branches",about:"/about",contact:"/contact",faq:"/faq",
};

export function HeroCarousel({ slides, localPreview = false, label = "Featured information", headingLevel = 1 }: {
  slides: readonly HeroCarouselSlide[];
  localPreview?: boolean;
  label?: string;
  headingLevel?: 1 | 2;
}) {
  const [activeIndex,setActiveIndex]=useState(0);
  const [paused,setPaused]=useState(false);
  const [reducedMotion,setReducedMotion]=useState(false);
  const [touchStart,setTouchStart]=useState<number|null>(null);
  const normalizedIndex=slides.length?activeIndex%slides.length:0;
  const current=slides[normalizedIndex];
  const Heading = headingLevel === 1 ? "h1" : "h2";
  const goTo=useCallback((index:number)=>setActiveIndex((index+slides.length)%Math.max(1,slides.length)),[slides.length]);

  useEffect(()=>{
    if(typeof window.matchMedia!=="function")return;
    const query=window.matchMedia("(prefers-reduced-motion: reduce)");
    const update=()=>setReducedMotion(query.matches);
    update();query.addEventListener("change",update);return()=>query.removeEventListener("change",update);
  },[]);
  useEffect(()=>{if(slides.length<2||paused||reducedMotion)return;const timer=window.setInterval(()=>setActiveIndex((index)=>(index+1)%slides.length),6500);return()=>window.clearInterval(timer);},[paused,reducedMotion,slides.length]);
  function onKeyDown(event:KeyboardEvent<HTMLElement>){
    if(event.key==="ArrowLeft"){event.preventDefault();goTo(normalizedIndex-1);}
    if(event.key==="ArrowRight"){event.preventDefault();goTo(normalizedIndex+1);}
  }
  function touchEnd(event:TouchEvent<HTMLElement>){
    if(touchStart===null)return;const delta=event.changedTouches[0].clientX-touchStart;
    if(Math.abs(delta)>42)goTo(normalizedIndex+(delta<0?1:-1));setTouchStart(null);
  }

  if(!slides.length)return <div className="hero-carousel-empty" role="status"><span className="eyebrow">No public slides</span><strong>Informational updates will appear here when authorized.</strong><span>Carousel content is not configured for display.</span></div>;

  return <section className={`hero-carousel${localPreview?" hero-carousel--local-preview":""}`} aria-label={label} aria-roledescription="carousel" tabIndex={0} onKeyDown={onKeyDown} onTouchStart={(event)=>setTouchStart(event.touches[0].clientX)} onTouchEnd={touchEnd}>
    <div className="hero-carousel__visual">
      <Image src={current.imageUrl} alt={current.imageAlt} fill loading="lazy" unoptimized sizes="(max-width: 760px) 100vw, 58vw" />
      {localPreview?<span className="hero-carousel__watermark">Development sample · not published</span>:null}
      <span className="hero-carousel__count">{String(normalizedIndex+1).padStart(2,"0")} <span>/</span> {String(slides.length).padStart(2,"0")}</span>
    </div>
    <div className="hero-carousel__content" aria-live={paused?"polite":"off"}>
      <p className="eyebrow">{localPreview?"Local visual study":"Nguni_Kush · information"}</p>
      <Heading>{current.title}</Heading>
      <p className="hero-carousel__description">{current.description}</p>
      {current.destination!=="none"&&!localPreview?<Link className="button customer-primary-action" href={destinationHref[current.destination]}>Explore <span aria-hidden="true">↗</span></Link>:null}
      {current.destination!=="none"&&localPreview?<Link className="hero-carousel__text-link" href={destinationHref[current.destination]}>View {current.destination}<span aria-hidden="true"> ↗</span></Link>:null}
      <div className="hero-carousel__controls">
        <div className="hero-carousel__arrows">
          <button type="button" aria-label="Previous slide" onClick={()=>goTo(normalizedIndex-1)} disabled={slides.length<2}>‹</button>
          <button type="button" aria-label="Next slide" onClick={()=>goTo(normalizedIndex+1)} disabled={slides.length<2}>›</button>
        </div>
        <div className="hero-carousel__pagination" role="group" aria-label="Choose slide">
          {slides.map((slide,index)=><button key={slide.id} type="button" aria-label={`Go to slide ${index+1}: ${slide.title}`} aria-pressed={index===normalizedIndex} onClick={()=>goTo(index)} />)}
        </div>
        {slides.length>1?<button type="button" className="hero-carousel__pause" onClick={()=>setPaused((value)=>!value)} aria-label={paused?"Play carousel":"Pause carousel"}>{paused?"Play":"Pause"}</button>:null}
      </div>
    </div>
  </section>;
}
