"use client";

import Image from "next/image";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { developmentFetch } from "@/lib/development-fetch";
import type { ManagedMedia } from "@/features/content-media/domain/models";
import type { HeroCarouselSlide } from "@/features/hero-carousel/domain/models";
import { HeroCarousel } from "./hero-carousel";

interface MediaOption { readonly id:string; readonly title:string; readonly description:string; readonly altText:string; readonly reviewStatus:string; readonly provenance:string; readonly imageUrl:string; }
interface Reviewer { readonly id:string; readonly displayName:string; }
interface ResponseState { slides?:HeroCarouselSlide[]; reviewers?:Reviewer[]; media?:MediaOption[]; message?:string; }
const statusLabel:Record<string,string>={draft:"Draft",pending_review:"In review",changes_requested:"Changes requested",approved_internal:"Approved internally",rejected:"Rejected",archived:"Archived"};

export function HeroCarouselWorkspace({canManage,canReview,canPublish}:{canManage:boolean;canReview:boolean;canPublish:boolean}){
  const[slides,setSlides]=useState<HeroCarouselSlide[]>([]);const[media,setMedia]=useState<MediaOption[]>([]);const[reviewers,setReviewers]=useState<Reviewer[]>([]);
  const[selectedId,setSelectedId]=useState("");const[creating,setCreating]=useState(false);const[editing,setEditing]=useState(false);const[loading,setLoading]=useState(true);const[busy,setBusy]=useState(false);const[error,setError]=useState("");const[notice,setNotice]=useState("");const[reviewNote,setReviewNote]=useState("");
  const selected=slides.find((slide)=>slide.id===selectedId)??slides.find((slide)=>slide.status!=="archived")??null;
  const formSlide=editing?selected:null;

  const refresh=useCallback(async()=>{setLoading(true);setError("");try{const response=await developmentFetch("/api/dev/management/hero-carousel?includeArchived=true",{cache:"no-store"});const data=await response.json() as ResponseState;if(!response.ok||!data.slides)throw new Error(data.message??"Carousel records could not be loaded.");setSlides(data.slides);setMedia(data.media??[]);setReviewers(data.reviewers??[]);if(selectedId&&!data.slides.some((item)=>item.id===selectedId))setSelectedId("");}catch(cause){setError(cause instanceof Error?cause.message:"Carousel records could not be loaded.");}finally{setLoading(false);}},[selectedId]);
  useEffect(()=>{const timer=window.setTimeout(()=>{void refresh();},0);return()=>window.clearTimeout(timer);},[refresh]);

  async function request(url:string,method:string,body?:unknown){
    const response=await developmentFetch(url,{method,headers:body===undefined?undefined:{"Content-Type":"application/json"},body:body===undefined?undefined:JSON.stringify(body)});
    const data=await response.json() as ResponseState & {slide?:HeroCarouselSlide;issues?:Array<{message:string}>};
    if(!response.ok)throw new Error([data.message,...(data.issues??[]).map((issue)=>issue.message)].filter(Boolean).join(" ")||"The carousel action failed.");
    if(data.slide)setSlides((items)=>items.some((item)=>item.id===data.slide!.id)?items.map((item)=>item.id===data.slide!.id?data.slide!:item):[...items,data.slide!]);
    setNotice(data.message??"Carousel updated.");return data;
  }

  async function save(event:FormEvent<HTMLFormElement>){
    event.preventDefault();if(busy)return;setBusy(true);setError("");setNotice("");const form=new FormData(event.currentTarget);
    try{
      const file=form.get("imageFile");let mediaId=String(form.get("mediaId")??"");
      if(file instanceof File&&file.size>0){
        const upload=new FormData();upload.set("file",file);upload.set("title",String(form.get("title")??""));upload.set("description",String(form.get("description")??""));upload.set("altText",String(form.get("imageAlt")??""));upload.set("scope","organization");upload.set("branchId","");upload.set("sourceInformation",String(form.get("sourceInformation")??""));upload.set("ownershipInformation",String(form.get("ownershipInformation")??""));upload.set("provenance",String(form.get("provenance")??"unknown_source"));upload.set("sourceMediaId","");
        const uploaded=await developmentFetch("/api/dev/management/media",{method:"POST",body:upload});const uploadData=await uploaded.json() as {media?:ManagedMedia;message?:string};if(!uploaded.ok||!uploadData.media)throw new Error(uploadData.message??"Image upload failed.");mediaId=uploadData.media.id;setNotice("Image stored in protected local media as a draft. It needs a separate media review before slide review.");
      }
      if(!mediaId)throw new Error("Select an image from the media library or upload one.");
      const payload={mediaId,title:String(form.get("title")??""),description:String(form.get("description")??""),destination:String(form.get("destination")??"none")};
      const path=formSlide?`/api/dev/management/hero-carousel/${formSlide.id}`:"/api/dev/management/hero-carousel";
      const response=await developmentFetch(path,{method:formSlide?"PUT":"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});const data=await response.json() as ResponseState&{slide?:HeroCarouselSlide;message?:string;issues?:Array<{message:string}>};if(!response.ok||!data.slide)throw new Error([data.message,...(data.issues??[]).map((issue)=>issue.message)].filter(Boolean).join(" ")||"Slide could not be saved.");
      setNotice(data.message??"Slide saved as a local draft.");setSelectedId(data.slide.id);setCreating(false);setEditing(false);await refresh();
    }catch(cause){setError(cause instanceof Error?cause.message:"Slide could not be saved.");}finally{setBusy(false);}
  }

  async function action(path:string,method="POST",body?:unknown){setBusy(true);setError("");setNotice("");try{await request(path,method,body);await refresh();}catch(cause){setError(cause instanceof Error?cause.message:"Carousel action failed.");}finally{setBusy(false);}}
  async function reorder(direction:-1|1){if(!selected)return;const active=slides.filter((slide)=>slide.status!=="archived");const index=active.findIndex((slide)=>slide.id===selected.id);const target=index+direction;if(index<0||target<0||target>=active.length)return;const next=[...active];[next[index],next[target]]=[next[target],next[index]];await action("/api/dev/management/hero-carousel/order","PUT",{ids:next.map((slide)=>slide.id)});}

  const previewSlides=slides.filter((slide)=>slide.status!=="archived");
  return <div className="hero-carousel-workspace" data-testid="hero-carousel-workspace">
    <div className="hero-carousel-workspace__toolbar"><div><span className="workspace-preview-flag">Local development data</span><span>{slides.length} slides</span></div>{canManage?<button className="button-primary" type="button" onClick={()=>{setCreating(true);setEditing(false);setSelectedId("");}}>New slide</button>:null}</div>
    <div className="hero-carousel-workspace__preview"><div className="hero-carousel-workspace__section-heading"><div><p className="eyebrow">Internal preview</p><h2>Slide presentation</h2></div><span>Not public unless separately reviewed and authorized</span></div><HeroCarousel slides={previewSlides} localPreview label="Internal slide preview" /></div>
    {error?<p className="hero-carousel-workspace__message hero-carousel-workspace__message--error" role="alert">{error}</p>:null}{notice?<p className="hero-carousel-workspace__message" role="status">{notice}</p>:null}
    {loading?<p className="hero-carousel-workspace__empty" role="status">Loading local slides…</p>:null}
    {!loading&&!slides.length?<p className="hero-carousel-workspace__empty">No slides yet. Create a local development draft to begin.</p>:null}
    <div className="hero-carousel-workspace__layout">
      <section className="hero-carousel-workspace__list" aria-label="Carousel slides">
        <div className="hero-carousel-workspace__list-heading"><h2>Slides</h2><label><input type="checkbox" checked={slides.some((slide)=>slide.status==="archived")} readOnly aria-label="Archived slides included" /> Includes archived</label></div>
        {slides.map((slide,index)=><button key={slide.id} type="button" className={`hero-carousel-row${selected?.id===slide.id?" is-selected":""}`} aria-pressed={selected?.id===slide.id} onClick={()=>{setSelectedId(slide.id);setCreating(false);setEditing(false);}}>
          <span className="hero-carousel-row__thumbnail"><Image src={slide.imageUrl} alt="" fill unoptimized sizes="5rem" /></span><span className="hero-carousel-row__copy"><strong>{slide.title}</strong><small>{String(index+1).padStart(2,"0")} · {slide.developmentFixture?"development fixture":slide.destination}</small></span><span className={`hero-carousel-status hero-carousel-status--${slide.status}`}>{statusLabel[slide.status]}</span>
        </button>)}
      </section>
      <section className="hero-carousel-workspace__detail" aria-label="Selected slide actions">
        {creating||editing?<form className="hero-carousel-form" onSubmit={save}>
          <div className="hero-carousel-form__heading"><div><p className="eyebrow">{editing?"Edit draft":"Create slide"}</p><h2>{editing?formSlide?.title:"New informational slide"}</h2></div><button type="button" className="icon-button" aria-label="Cancel slide editing" onClick={()=>{setCreating(false);setEditing(false);}}>×</button></div>
          <label>Title<input name="title" required minLength={2} maxLength={100} defaultValue={formSlide?.title??""} /></label>
          <label>Description<textarea name="description" maxLength={320} defaultValue={formSlide?.description??""} rows={3} /></label>
          <label>Informational destination<select name="destination" defaultValue={formSlide?.destination??"none"}><option value="none">No destination</option><option value="branches">Branch directory</option><option value="about">About</option><option value="contact">Contact</option><option value="faq">FAQ</option></select></label>
          <label>Select protected image<select name="mediaId" defaultValue={formSlide?.mediaId??""}><option value="">Choose a media-library image</option>{media.map((item)=><option key={item.id} value={item.id}>{item.title} · {statusLabel[item.reviewStatus]??item.reviewStatus}</option>)}</select></label>
          <div className="hero-carousel-form__upload"><label>Or upload an image<input name="imageFile" type="file" accept="image/jpeg,image/png,image/webp" /></label><label>Image alternative text<input name="imageAlt" maxLength={300} placeholder="Describe the image" /></label><label>Source information<input name="sourceInformation" maxLength={500} placeholder="Where this image came from" /></label><label>Ownership information<input name="ownershipInformation" maxLength={500} placeholder="Rights or ownership status" /></label><label>Image provenance<select name="provenance" defaultValue="unknown_source"><option value="unknown_source">Unknown source</option><option value="original_photograph">Original photograph</option><option value="edited_photograph">Edited photograph</option><option value="ai_generated_illustration">AI-generated illustration</option><option value="client_supplied_concept">Client-supplied concept</option></select></label></div>
          <p className="hero-carousel-form__note">Uploaded images enter the protected media library as drafts. Internal media approval is required before slide review; publication remains a separate permission.</p>
          <div className="hero-carousel-form__actions"><button className="button-primary" type="submit" disabled={busy}>{busy?"Saving…":"Save local draft"}</button><button className="button-secondary" type="button" onClick={()=>{setCreating(false);setEditing(false);}}>Cancel</button></div>
        </form>:selected?<div className="hero-carousel-detail-card">
          <div className="hero-carousel-detail-card__image"><Image src={selected.imageUrl} alt={selected.imageAlt} fill unoptimized sizes="(max-width: 760px) 100vw, 40vw" /></div>
          <div className="hero-carousel-detail-card__heading"><div><p className="eyebrow">Slide status</p><h2>{selected.title}</h2></div><span className={`hero-carousel-status hero-carousel-status--${selected.status}`}>{statusLabel[selected.status]}</span></div>
          <p>{selected.description||"No description"}</p><dl><div><dt>Image review</dt><dd>{statusLabel[selected.imageReviewStatus]??selected.imageReviewStatus}</dd></div><div><dt>Destination</dt><dd>{selected.destination}</dd></div><div><dt>Display state</dt><dd>{selected.publishedAt?(selected.enabled?"Published and enabled":"Published but disabled"):"Not published"}</dd></div></dl>
          {selected.reviewNote?<p className="hero-carousel-detail-card__note"><strong>Review note</strong><br />{selected.reviewNote}</p>:null}
          {canManage&&selected.status!=="archived"?<div className="hero-carousel-action-group"><div className="hero-carousel-action-row"><button type="button" className="button-secondary" onClick={()=>{setEditing(true);setCreating(false);}}>Edit draft</button><button type="button" className="button-secondary" onClick={()=>void reorder(-1)} disabled={selected.position===0||busy}>Move up</button><button type="button" className="button-secondary" onClick={()=>void reorder(1)} disabled={selected.position>=previewSlides.length-1||busy}>Move down</button></div>
            <label className="hero-carousel-reviewer">Assign internal reviewer<select value={selected.assignedReviewerIdentityId??""} onChange={(event)=>{if(event.target.value)void action(`/api/dev/management/hero-carousel/${selected.id}/reviewer`,"POST",{reviewerId:event.target.value});}}><option value="">Choose reviewer</option>{reviewers.map((reviewer)=><option key={reviewer.id} value={reviewer.id}>{reviewer.displayName}</option>)}</select></label>
            {!["pending_review"].includes(selected.status)&&selected.imageReviewStatus==="approved_internal"?<button type="button" className="button-secondary" disabled={busy||!selected.assignedReviewerIdentityId} onClick={()=>void action(`/api/dev/management/hero-carousel/${selected.id}/submit`)}>Submit for internal review</button>:selected.imageReviewStatus!=="approved_internal"?<p className="hero-carousel-inline-note">Image review is required before the slide can be submitted. <a href="/head-office/media">Open media library</a></p>:null}
            {selected.publishedAt?<button type="button" className="button-secondary" disabled={busy||!canPublish} onClick={()=>void action(`/api/dev/management/hero-carousel/${selected.id}/publish`,"POST",{published:false})}>Unpublish slide</button>:null}
            {canPublish&&selected.status==="approved_internal"&&!selected.publishedAt?<button type="button" className="button-primary" disabled={busy} onClick={()=>void action(`/api/dev/management/hero-carousel/${selected.id}/publish`,"POST",{published:true})}>Authorize public display</button>:null}
            {selected.publishedAt?<label className="hero-carousel-enable"><input type="checkbox" checked={selected.enabled} disabled={busy||!canPublish} onChange={(event)=>void action(`/api/dev/management/hero-carousel/${selected.id}`,"PATCH",{enabled:event.target.checked})} />Slide enabled on customer home</label>:null}
            <button type="button" className="hero-carousel-text-action" disabled={busy} onClick={()=>void action(`/api/dev/management/hero-carousel/${selected.id}`,"PATCH",{archived:true})}>Archive slide</button>
          </div>:null}
          {selected.status==="archived"&&canManage?<button type="button" className="button-secondary" disabled={busy} onClick={()=>void action(`/api/dev/management/hero-carousel/${selected.id}`,"PATCH",{archived:false})}>Restore slide</button>:null}
          {canReview&&selected.status==="pending_review"?<form className="hero-carousel-review-form" onSubmit={(event)=>event.preventDefault()}><label>Internal review note<textarea value={reviewNote} maxLength={2000} rows={3} onChange={(event)=>setReviewNote(event.target.value)} /></label><div className="hero-carousel-action-row"><button type="button" className="button-primary" disabled={busy} onClick={()=>void action(`/api/dev/management/hero-carousel/${selected.id}/review`,"POST",{action:"approved_internal",note:reviewNote})}>Approve internally</button><button type="button" className="button-secondary" disabled={busy} onClick={()=>void action(`/api/dev/management/hero-carousel/${selected.id}/review`,"POST",{action:"changes_requested",note:reviewNote})}>Request changes</button><button type="button" className="button-secondary" disabled={busy} onClick={()=>void action(`/api/dev/management/hero-carousel/${selected.id}/review`,"POST",{action:"rejected",note:reviewNote})}>Reject</button></div><p>Internal approval does not publish the slide. A separate authorized publisher is required.</p></form>:null}
        </div>:<p className="hero-carousel-workspace__empty">Select a slide to review its details.</p>}
      </section>
    </div>
  </div>;
}
