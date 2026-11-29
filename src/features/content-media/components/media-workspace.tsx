"use client";

import { developmentFetch } from "@/lib/development-fetch";

import Image from "next/image";
import { useEffect, useState, type FormEvent } from "react";
import type { ManagedBranch } from "@/features/management/domain/models";
import type { ManagedMedia, MediaProvenance, MediaReviewStatus } from "@/features/content-media/domain/models";

interface Props { mode: "branch" | "head-office"; initialMedia: readonly ManagedMedia[]; branches: readonly ManagedBranch[]; branchId?: string; visualStudio?: boolean }
const provenanceLabels: Record<MediaProvenance, string> = { original_photograph: "Original photograph", edited_photograph: "Edited photograph", ai_generated_illustration: "AI-generated illustration", client_supplied_concept: "Client-supplied concept", unknown_source: "Unknown source" };
const statusLabels: Record<MediaReviewStatus, string> = { draft: "Draft", pending_review: "Pending review", changes_requested: "Changes requested", approved_internal: "Approved for internal use", rejected: "Rejected", archived: "Archived" };

export function MediaWorkspace({ mode, initialMedia, branches, branchId, visualStudio = false }: Props) {
  const [media, setMedia] = useState(initialMedia);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [sourceId, setSourceId] = useState("");
  const [search, setSearch] = useState("");
  const [scope, setScope] = useState("");
  const [branch, setBranch] = useState("");
  const [provenance, setProvenance] = useState("");
  const [reviewStatus, setReviewStatus] = useState("");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [includeArchived, setIncludeArchived] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const selected = media.find((item) => item.id === selectedId) ?? null;
  const source = media.find((item) => item.id === (selected?.sourceMediaId ?? sourceId)) ?? null;

  async function refresh() {
    const params = new URLSearchParams();
    if (mode === "branch") { params.set("scope", "branch"); params.set("branchId", branchId ?? ""); }
    else { if (scope) params.set("scope", scope); if (branch) { params.set("scope", "branch"); params.set("branchId", branch); } }
    if (search.trim()) params.set("search", search.trim());
    if (provenance) params.set("provenance", provenance);
    if (reviewStatus) params.set("reviewStatus", reviewStatus);
    if (includeArchived) params.set("includeArchived", "true");
    const response = await developmentFetch(`/api/dev/management/media?${params}`, { cache: "no-store" });
    const result = await response.json() as { media?: ManagedMedia[]; message?: string };
    if (!response.ok || !result.media) throw new Error(result.message ?? "Could not load media records.");
    setMedia(result.media);
    if (selectedId && !result.media.some((item) => item.id === selectedId)) setSelectedId(null);
  }

  useEffect(() => {
    const timer = window.setTimeout(() => { void refresh().catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Could not load media.")); }, 180);
    return () => window.clearTimeout(timer);
    // Filter values identify the requested list.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [branch, branchId, includeArchived, mode, provenance, reviewStatus, scope, search]);

  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get("mediaId");
    if (requested && media.some((item) => item.id === requested)) {
      const timer = window.setTimeout(() => setSelectedId(requested), 0);
      return () => window.clearTimeout(timer);
    }
  }, [media]);

  async function submitUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    try {
      const response = await developmentFetch("/api/dev/management/media", { method: "POST", body: form });
      const result = await response.json() as { media?: ManagedMedia; message?: string };
      if (!response.ok || !result.media) throw new Error(result.message ?? "Upload failed.");
      setNotice("Image and metadata saved to local development storage. This image is not public."); setSelectedId(result.media.id); await refresh();
      formElement.reset();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Upload failed."); }
    finally { setBusy(false); }
  }

  async function updateMetadata(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!selected) return;
    const form = new FormData(event.currentTarget);
    const nextScope = mode === "branch" ? "branch" : String(form.get("scope"));
    const branchValue = mode === "branch" ? branchId ?? "" : String(form.get("branchId") ?? "");
    const payload = { title: String(form.get("title") ?? ""), description: String(form.get("description") ?? ""), altText: String(form.get("altText") ?? ""), scope: nextScope, branchId: nextScope === "organization" ? null : branchValue, sourceInformation: String(form.get("sourceInformation") ?? ""), ownershipInformation: String(form.get("ownershipInformation") ?? ""), provenance: String(form.get("provenance")), sourceMediaId: selected.sourceMediaId };
    await mutate(`/api/dev/management/media/${selected.id}`, "PUT", payload, "Media metadata saved.");
  }

  async function review(status: Exclude<MediaReviewStatus, "archived">) {
    if (!selected) return;
    const note = window.prompt("Internal review note (optional):", selected.reviewNote);
    if (note === null) return;
    await mutate(`/api/dev/management/media/${selected.id}/review`, "POST", { status, note }, `Internal review status changed to ${statusLabels[status]}. This is not public or commercial approval.`);
  }

  async function archive() {
    if (!selected) return;
    await mutate(`/api/dev/management/media/${selected.id}`, "PATCH", { archived: selected.reviewStatus !== "archived" }, selected.reviewStatus === "archived" ? "Image restored." : "Image archived.");
  }

  async function mutate(url: string, method: string, payload: unknown, success: string) {
    setError(""); setNotice("");
    try {
      const response = await developmentFetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const result = await response.json() as { media?: ManagedMedia; message?: string };
      if (!response.ok || !result.media) throw new Error(result.message ?? "Could not save changes.");
      setNotice(success); setSelectedId(result.media.id); await refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not save changes."); }
  }

  const branchOptions = branches.map((item) => <option key={item.id} value={item.id}>{item.displayName}</option>);
  return <div className="media-workspace">
    <p className="content-workspace__notice">Private media workspace · local development files · never served from the customer storefront.</p>
    {error ? <p className="content-workspace__feedback content-workspace__feedback--error" role="alert">{error}</p> : null}
    {notice ? <p className="content-workspace__feedback content-workspace__feedback--success" role="status">{notice}</p> : null}
    <section className="media-upload-panel" aria-labelledby="media-upload-title"><div><p className="eyebrow">Local image library</p><h2 id="media-upload-title">Add an internal image</h2><p>JPEG, PNG or WebP · maximum 10 MiB · original files are retained.</p></div>
      <form className="management-form" onSubmit={submitUpload}>
        <label className="form-field">Image file<input name="file" type="file" accept="image/jpeg,image/png,image/webp" required /></label>
        <label className="form-field">Title<input name="title" required minLength={2} maxLength={160} /></label>
        <div className="form-grid"><label className="form-field">Provenance<select name="provenance" defaultValue="unknown_source">{Object.entries(provenanceLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><label className="form-field">Scope<select name="scope" defaultValue={mode === "branch" ? "branch" : "organization"} disabled={mode === "branch"}><option value="organization">Organisation</option><option value="branch">Branch</option></select></label></div>
        {mode === "head-office" ? <label className="form-field">Branch association<select name="branchId" defaultValue=""><option value="">No branch (organisation scope)</option>{branchOptions}</select></label> : <input type="hidden" name="branchId" value={branchId ?? ""} />}
        <label className="form-field">Description<textarea name="description" rows={2} maxLength={2000} /></label><label className="form-field">Alternative text<input name="altText" maxLength={300} /></label>
        <div className="form-grid"><label className="form-field">Source information<input name="sourceInformation" maxLength={500} /></label><label className="form-field">Ownership / rights information<input name="ownershipInformation" maxLength={500} /></label></div>
        <label className="form-field">New version / replacement candidate source (optional){visualStudio ? <select name="sourceMediaId" value={sourceId} onChange={(event) => setSourceId(event.target.value)}><option value="">Original image</option>{media.filter((item) => item.sourceMediaId === null && item.reviewStatus !== "archived").map((item) => <option key={item.id} value={item.id}>{item.title} · {item.originalFilename}</option>)}</select> : <select name="sourceMediaId" defaultValue=""><option value="">Original image</option>{media.filter((item) => item.sourceMediaId === null && item.reviewStatus !== "archived").map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select>}<small className="content-muted">Creates a linked version for review. The source file is preserved and is never overwritten.</small></label>
        <button className="button-primary" type="submit" disabled={busy}>{busy ? "Saving image…" : "Save internal image"}</button>
      </form>
    </section>
    <div className="media-toolbar" role="search"><label>Search media<input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Title, filename or description" /></label>
      {mode === "head-office" ? <><label>Scope<select value={scope} onChange={(event) => { setScope(event.target.value); setBranch(""); }}><option value="">All scopes</option><option value="organization">Organisation</option><option value="branch">Branch</option></select></label><label>Branch<select value={branch} onChange={(event) => { setBranch(event.target.value); setScope(""); }}><option value="">All branches</option>{branches.map((item) => <option key={item.id} value={item.id}>{item.displayName}</option>)}</select></label></> : null}
      <label>Provenance<select value={provenance} onChange={(event) => setProvenance(event.target.value)}><option value="">All sources</option>{Object.entries(provenanceLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><label>Review<select value={reviewStatus} onChange={(event) => setReviewStatus(event.target.value)}><option value="">All statuses</option>{Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><label className="content-toolbar__check"><input type="checkbox" checked={includeArchived} onChange={(event) => setIncludeArchived(event.target.checked)} />Include archived</label><div className="media-view-toggle" role="group" aria-label="Media display"><button type="button" aria-pressed={viewMode === "grid"} onClick={() => setViewMode("grid")}>Grid</button><button type="button" aria-pressed={viewMode === "list"} onClick={() => setViewMode("list")}>List</button></div>
    </div>
    {visualStudio ? <section className="visual-studio-panel" aria-labelledby="visual-title"><div className="content-detail__heading"><div><p className="eyebrow">Internal image review</p><h2 id="visual-title">Visual Studio</h2></div><p>Compare an original and its derived image. No image generation service is connected.</p></div>{selected ? <div className="visual-studio-compare">{source ? <figure><Image src={`/api/dev/management/media/${source.id}/file`} alt={source.altText || source.title} width={source.width} height={source.height} unoptimized /><figcaption>Original · {source.title}</figcaption></figure> : <p className="content-muted">Select a derived image to compare with its source.</p>}<figure><Image src={`/api/dev/management/media/${selected.id}/file`} alt={selected.altText || selected.title} width={selected.width} height={selected.height} unoptimized /><figcaption>{source ? "Derived image" : "Selected image"} · {selected.title}</figcaption></figure></div> : null}</section> : null}
    <div className="media-layout"><section className={`media-grid${viewMode === "list" ? " media-grid--list" : ""}`} aria-label="Internal media items">{media.length === 0 ? <div className="workspace-empty"><p className="workspace-empty__eyebrow">Local media</p><h2>No matching images</h2><p>Upload a development image or change the filters. No commercial assets are supplied.</p></div> : media.map((item) => <button className="media-tile" type="button" key={item.id} aria-pressed={selectedId === item.id} onClick={() => setSelectedId(item.id)}><Image src={`/api/dev/management/media/${item.id}/file`} alt="" width={item.width} height={item.height} unoptimized /><span className="media-tile__title">{item.title}</span><span>{statusLabels[item.reviewStatus]} · {provenanceLabels[item.provenance]}</span></button>)}</section>
      <section className="media-detail" aria-live="polite">{selected ? <><div className="content-detail__heading"><div><p className="eyebrow">{statusLabels[selected.reviewStatus]} · {provenanceLabels[selected.provenance]}</p><h2>{selected.title}</h2></div><button className="button-secondary" type="button" onClick={() => void archive()}>{selected.reviewStatus === "archived" ? "Restore" : "Archive"}</button></div><Image className="media-detail__preview" src={`/api/dev/management/media/${selected.id}/file`} alt={selected.altText || selected.title} width={selected.width} height={selected.height} unoptimized /><dl className="content-metadata"><div><dt>Original filename</dt><dd>{selected.originalFilename}</dd></div><div><dt>Format and size</dt><dd>{selected.mimeType} · {Math.ceil(selected.sizeBytes / 1024)} KB · {selected.width} × {selected.height}</dd></div><div><dt>Scope</dt><dd>{selected.scope === "organization" ? "Organisation" : branches.find((item) => item.id === selected.branchId)?.displayName ?? "Branch"}</dd></div><div><dt>Source</dt><dd>{selected.sourceInformation || "Not provided"}</dd></div><div><dt>Rights information</dt><dd>{selected.ownershipInformation || "Not provided"}</dd></div><div><dt>Derived from</dt><dd>{selected.sourceMediaTitle ?? "Original image"}</dd></div><div><dt>Development reviewer</dt><dd>{selected.reviewer || "Not reviewed"}</dd></div></dl><form className="management-form" onSubmit={updateMetadata}><label className="form-field">Title<input name="title" defaultValue={selected.title} required minLength={2} maxLength={160} /></label><label className="form-field">Description<textarea name="description" defaultValue={selected.description} rows={2} maxLength={2000} /></label><label className="form-field">Alternative text<input name="altText" defaultValue={selected.altText} maxLength={300} /></label><label className="form-field">Source information<input name="sourceInformation" defaultValue={selected.sourceInformation} maxLength={500} /></label><label className="form-field">Ownership / rights information<input name="ownershipInformation" defaultValue={selected.ownershipInformation} maxLength={500} /></label><label className="form-field">Provenance<select name="provenance" defaultValue={selected.provenance}>{Object.entries(provenanceLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>{mode === "head-office" ? <><label className="form-field">Scope<select name="scope" defaultValue={selected.scope}><option value="organization">Organisation</option><option value="branch">Branch</option></select></label><label className="form-field">Branch association<select name="branchId" defaultValue={selected.branchId ?? ""}><option value="">No branch (organisation scope)</option>{branchOptions}</select></label></> : null}<button className="button-secondary" type="submit">Save metadata</button></form>{selected.reviewStatus !== "archived" ? <section className="media-review"><h3>Internal review · no publication</h3><p>{selected.reviewNote || "No review note."}</p><div>{(["pending_review", "changes_requested", "approved_internal", "rejected"] as const).map((status) => <button key={status} className="button-secondary" type="button" onClick={() => void review(status)}>{statusLabels[status]}</button>)}</div></section> : null}<section className="revision-history"><h3>Version and review history</h3><ol>{selected.revisions.map((revision) => <li key={revision.id}><strong>{revision.action.replaceAll("_", " ")}</strong><time>{new Date(revision.occurredAt).toLocaleString()}</time><small>{revision.actor}{revision.reviewNote ? ` · ${revision.reviewNote}` : ""}</small></li>)}</ol></section></> : <div className="workspace-empty"><p className="workspace-empty__eyebrow">Internal media</p><h2>Select an image</h2><p>Choose an item to view its metadata, provenance and history.</p></div>}</section></div>
  </div>;
}
