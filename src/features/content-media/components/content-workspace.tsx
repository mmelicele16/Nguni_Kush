"use client";

import { developmentFetch } from "@/lib/development-fetch";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import type { ContentCategory, InternalContentInput, InternalContentRecord } from "@/features/content-media/domain/models";
import type { ManagedBranch } from "@/features/management/domain/models";

interface Props {
  mode: "branch" | "head-office";
  initialRecords: readonly InternalContentRecord[];
  categories: readonly ContentCategory[];
  branches: readonly ManagedBranch[];
  branchId?: string;
}

export function ContentWorkspace({ mode, initialRecords, categories: initialCategories, branches, branchId }: Props) {
  const [records, setRecords] = useState(initialRecords);
  const [categories, setCategories] = useState(initialCategories);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [creating, setCreating] = useState(false);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [tagFilter, setTagFilter] = useState("");
  const [scopeFilter, setScopeFilter] = useState("");
  const [branchFilter, setBranchFilter] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const selected = records.find((record) => record.id === selectedId) ?? null;
  const query = useMemo(() => {
    const params = new URLSearchParams();
    if (search.trim()) params.set("search", search.trim());
    if (categoryFilter) params.set("categoryId", categoryFilter);
    if (tagFilter.trim()) params.set("tag", tagFilter.trim());
    if (mode === "branch") { params.set("scope", "branch"); params.set("branchId", branchId ?? ""); }
    else {
      if (scopeFilter) params.set("scope", scopeFilter);
      if (branchFilter) { params.set("scope", "branch"); params.set("branchId", branchFilter); }
    }
    if (showArchived) params.set("includeArchived", "true");
    return params.toString();
  }, [branchFilter, branchId, categoryFilter, mode, scopeFilter, search, showArchived, tagFilter]);

  const refresh = useCallback(async (keepSelection = true) => {
    setLoading(true); setError("");
    try {
      const response = await developmentFetch(`/api/dev/management/content?${query}`, { cache: "no-store" });
      const result = await response.json() as { records?: InternalContentRecord[]; message?: string };
      if (!response.ok || !result.records) throw new Error(result.message ?? "Could not load internal records.");
      setRecords(result.records);
      if (!keepSelection || (selectedId && !result.records.some((record) => record.id === selectedId))) setSelectedId(null);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not load internal records."); }
    finally { setLoading(false); }
  }, [query, selectedId]);

  async function refreshCategories() {
    const response = await developmentFetch("/api/dev/management/content/categories?includeArchived=true", { cache: "no-store" });
    const result = await response.json() as { categories?: ContentCategory[] };
    if (response.ok && result.categories) setCategories(result.categories);
  }

  useEffect(() => { const timer = window.setTimeout(() => { void refresh(); }, 180); return () => window.clearTimeout(timer); }, [refresh]);

  async function saveRecord(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const scope = mode === "branch" ? "branch" : String(form.get("scope"));
    const payload: InternalContentInput = {
      scope: scope as InternalContentInput["scope"],
      branchId: scope === "organization" ? null : mode === "branch" ? branchId ?? null : String(form.get("branchId") ?? ""),
      title: String(form.get("title") ?? ""),
      body: String(form.get("body") ?? ""),
      categoryId: String(form.get("categoryId") ?? "") || null,
      tags: String(form.get("tags") ?? "").split(",").map((tag) => tag.trim()).filter(Boolean),
    };
    setError(""); setNotice("");
    try {
      const response = await developmentFetch(creating ? "/api/dev/management/content" : `/api/dev/management/content/${selectedId}`, {
        method: creating ? "POST" : "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
      });
      const result = await response.json() as { record?: InternalContentRecord; message?: string; issues?: Array<{ field: string; message: string }> };
      if (!response.ok || !result.record) throw new Error([result.message, ...(result.issues ?? []).map((issue) => issue.message)].filter(Boolean).join(" ") || "Could not save internal content.");
      setNotice("Draft saved to the local development database."); setCreating(false); setEditing(false); setSelectedId(result.record.id);
      await refreshCategories(); await refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not save internal content."); }
  }

  async function toggleArchive(record: InternalContentRecord) {
    setError(""); setNotice("");
    try {
      const response = await developmentFetch(`/api/dev/management/content/${record.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ archived: record.status !== "archived" }) });
      const result = await response.json() as { record?: InternalContentRecord; message?: string };
      if (!response.ok || !result.record) throw new Error(result.message ?? "Could not update the record.");
      setNotice(record.status === "archived" ? "Draft restored." : "Draft archived."); await refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not update the record."); }
  }

  async function saveCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement); const id = String(form.get("categoryId") ?? "");
    const payload = { name: String(form.get("name") ?? "") };
    try {
      const response = await developmentFetch(id ? `/api/dev/management/content/categories/${id}` : "/api/dev/management/content/categories", {
        method: id ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
      });
      const result = await response.json() as { message?: string };
      if (!response.ok) throw new Error(result.message ?? "Could not save category.");
      await refreshCategories(); setNotice(id ? "Category updated." : "Category created."); formElement.reset();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not save category."); }
  }

  async function toggleCategory(category: ContentCategory) {
    try {
      const response = await developmentFetch(`/api/dev/management/content/categories/${category.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ archived: !category.archived }) });
      const result = await response.json() as { message?: string };
      if (!response.ok) throw new Error(result.message ?? "Could not update category.");
      await refreshCategories(); setNotice(category.archived ? "Category restored." : "Category archived.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not update category."); }
  }

  const formRecord = creating ? null : selected;

  return <div className="content-workspace">
    <p className="content-workspace__notice">Internal drafts · local development data · never published to the customer storefront.</p>
    {error ? <p className="content-workspace__feedback content-workspace__feedback--error" role="alert">{error}</p> : null}
    {notice ? <p className="content-workspace__feedback content-workspace__feedback--success" role="status">{notice}</p> : null}
    <div className="content-toolbar" role="search">
      <label>Search internal content<input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Title, text, or tag" /></label>
      <label>Category<select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}><option value="">All categories</option>{categories.filter((category) => !category.archived).map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
      <label>Tag<input value={tagFilter} onChange={(event) => setTagFilter(event.target.value)} placeholder="Exact tag" /></label>
      {mode === "head-office" ? <>
        <label>Scope<select value={scopeFilter} onChange={(event) => { setScopeFilter(event.target.value); setBranchFilter(""); }}><option value="">All scopes</option><option value="organization">Organisation</option><option value="branch">Branch</option></select></label>
        <label>Branch<select value={branchFilter} onChange={(event) => { setBranchFilter(event.target.value); setScopeFilter(""); }}><option value="">All branches</option>{branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.displayName}</option>)}</select></label>
      </> : null}
      <label className="content-toolbar__check"><input type="checkbox" checked={showArchived} onChange={(event) => setShowArchived(event.target.checked)} />Include archived</label>
      <button className="button-primary" type="button" onClick={() => { setSelectedId(null); setCreating(true); setEditing(true); }}>Create internal draft</button>
    </div>

    {mode === "head-office" ? <section className="category-manager" aria-labelledby="category-manager-title">
      <details><summary id="category-manager-title">Manage internal categories <span>{categories.filter((category) => !category.archived).length} active</span></summary>
        <form className="category-manager__form" onSubmit={saveCategory}><label>New category<input name="name" required minLength={1} maxLength={60} /></label><button className="button-secondary" type="submit">Add category</button></form>
        <ul>{categories.map((category) => <li key={category.id}><form onSubmit={saveCategory}><input type="hidden" name="categoryId" value={category.id} /><label className="sr-only" htmlFor={`category-${category.id}`}>Category name</label><input id={`category-${category.id}`} name="name" defaultValue={category.name} required maxLength={60} disabled={category.archived} /><span>{category.archived ? "Archived" : "Active"}</span><button className="button-secondary" type="submit" disabled={category.archived}>Save name</button><button className="button-secondary" type="button" onClick={() => void toggleCategory(category)}>{category.archived ? "Restore" : "Archive"}</button></form></li>)}</ul>
      </details>
    </section> : null}

    <div className="content-layout">
      <section className="content-list" aria-labelledby="content-list-title">
        <div className="content-list__heading"><h2 id="content-list-title">Internal records</h2><span>{records.length} shown</span></div>
        {loading ? <p className="content-state" role="status">Loading internal records…</p> : records.length === 0 ? <div className="workspace-empty"><p className="workspace-empty__eyebrow">Private workspace</p><h2>No matching internal records</h2><p>Create a draft or adjust the search and filters. Internal content stays unpublished.</p></div> : <ul className="content-record-list">{records.map((record) => <li key={record.id}><button type="button" aria-pressed={selectedId === record.id} onClick={() => { setSelectedId(record.id); setCreating(false); setEditing(false); }}><span className="content-record-list__top"><strong>{record.title}</strong><span className={`content-status content-status--${record.status}`}>{record.status === "archived" ? "Archived" : "Draft"}</span></span><span className="content-record-list__meta">{record.scope === "organization" ? "Organisation" : branches.find((branch) => branch.id === record.branchId)?.displayName ?? "Branch"} · {record.categoryName ?? "Uncategorised"}</span><span className="content-record-list__tags">{record.tags.join(" · ") || "No tags"}</span><span className="content-record-list__date">Updated {new Date(record.updatedAt).toLocaleString()}</span></button></li>)}</ul>}
      </section>

      <section className="content-detail" aria-live="polite">
        {editing ? <form className="management-form content-editor" onSubmit={saveRecord}>
          <div className="content-detail__heading"><div><p className="eyebrow">Internal · unpublished</p><h2>{creating ? "Create draft" : "Edit draft"}</h2></div><button type="button" className="button-secondary" onClick={() => { setEditing(false); setCreating(false); }}>Cancel</button></div>
          {mode === "head-office" ? <div className="form-grid"><label className="form-field">Association scope<select name="scope" defaultValue={formRecord?.scope ?? "organization"}><option value="organization">Organisation</option><option value="branch">Branch</option></select></label><label className="form-field">Branch association<select name="branchId" defaultValue={formRecord?.branchId ?? ""}><option value="">Select for branch scope</option>{branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.displayName}</option>)}</select></label></div> : <input type="hidden" name="scope" value="branch" />}
          <label className="form-field">Title<input name="title" required minLength={2} maxLength={160} defaultValue={formRecord?.title ?? ""} /></label>
          <label className="form-field">Content<textarea name="body" rows={7} maxLength={30000} defaultValue={formRecord?.body ?? ""} /></label>
          <div className="form-grid"><label className="form-field">Category<select name="categoryId" defaultValue={formRecord?.categoryId ?? ""}><option value="">No category</option>{categories.map((category) => category.id === formRecord?.categoryId || !category.archived ? <option key={category.id} value={category.id} disabled={category.archived}>{category.name}{category.archived ? " · archived" : ""}</option> : null)}</select></label><label className="form-field">Tags<input name="tags" maxLength={930} defaultValue={formRecord?.tags.join(", ") ?? ""} placeholder="Separate tags with commas" /></label></div>
          <div className="management-form__footer"><span className="form-dirty-state">Saved as internal draft only</span><div className="form-actions"><button className="button-primary" type="submit">Save draft</button></div></div>
        </form> : selected ? <>
          <div className="content-detail__heading"><div><p className="eyebrow">{selected.scope === "organization" ? "Organisation" : "Branch association"} · {selected.status === "archived" ? "Archived" : "Draft"}</p><h2>{selected.title}</h2></div><div className="content-detail__actions">{selected.status === "draft" ? <button className="button-secondary" type="button" onClick={() => setEditing(true)}>Edit</button> : null}<button className="button-secondary" type="button" onClick={() => void toggleArchive(selected)}>{selected.status === "archived" ? "Restore" : "Archive"}</button></div></div>
          <dl className="content-metadata"><div><dt>Category</dt><dd>{selected.categoryName ?? "None"}</dd></div><div><dt>Branch</dt><dd>{selected.branchId ? branches.find((branch) => branch.id === selected.branchId)?.displayName ?? "Unavailable" : "Organisation-wide"}</dd></div><div><dt>Created</dt><dd>{new Date(selected.createdAt).toLocaleString()}</dd></div><div><dt>Modified</dt><dd>{new Date(selected.updatedAt).toLocaleString()}</dd></div><div><dt>Tags</dt><dd>{selected.tags.join(", ") || "None"}</dd></div></dl>
          <div className="content-detail__body">{selected.body ? selected.body.split("\n").map((line, index) => <p key={index}>{line || " "}</p>) : <p className="content-muted">No body text.</p>}</div>
          <section className="revision-history"><h3>Revision history</h3>{selected.revisions.length ? <ol>{selected.revisions.map((revision) => <li key={revision.id}><strong>{revision.action.replaceAll("_", " ")}</strong><time>{new Date(revision.occurredAt).toLocaleString()}</time><small>{revision.actor}</small></li>)}</ol> : <p>No revisions.</p>}</section>
        </> : <div className="workspace-empty"><p className="workspace-empty__eyebrow">Internal content</p><h2>Select a record</h2><p>Choose a draft to review its details and revision history.</p></div>}
      </section>
    </div>
  </div>;
}
