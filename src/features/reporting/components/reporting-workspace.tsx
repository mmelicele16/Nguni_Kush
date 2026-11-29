"use client";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import type { ReportId, ReportResult, ReportSort } from "../domain/models";
import { reportIds, reportLabels } from "../domain/models";

type BranchOption = { id: string; displayName: string };
const statusOptions: Partial<Record<ReportId, readonly string[]>> = {
  branches: ["active", "inactive"], staff: ["active", "inactive"], accounts: ["active", "disabled"], content: ["created", "updated", "archived", "restored"],
  media: ["draft", "pending_review", "changes_requested", "approved_internal", "rejected"], reviews: ["submit", "assign", "under_review", "changes_requested", "internally_accepted", "rejected"], "product-information":["draft","submitted","changes_requested","internally_accepted","rejected","archived"],
  compliance: ["draft", "submitted", "under_review", "changes_requested", "internally_accepted", "rejected", "withdrawn", "archived"], deadlines: ["review", "expiry"],
};

export function ReportingWorkspace({ branches, initialSearch = "" }: { branches: readonly BranchOption[]; initialSearch?: string }) {
  const initial = useMemo(() => new URLSearchParams(initialSearch), [initialSearch]);
  const [report, setReport] = useState<ReportId>((initial.get("report") as ReportId) || "branches");
  const [query, setQuery] = useState(initial.get("q") ?? "");
  const [from, setFrom] = useState(initial.get("from") ?? "");
  const [to, setTo] = useState(initial.get("to") ?? "");
  const [branchId, setBranchId] = useState(initial.get("branchId") ?? "");
  const [status, setStatus] = useState(initial.get("status") ?? "");
  const [sort, setSort] = useState<ReportSort>((initial.get("sort") as ReportSort) || "occurredAt");
  const [direction, setDirection] = useState<"asc" | "desc">((initial.get("direction") as "asc" | "desc") || "desc");
  const [page, setPage] = useState(Number(initial.get("page") || 1));
  const [result, setResult] = useState<ReportResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [appliedSearch, setAppliedSearch] = useState(initialSearch);
  const params = useMemo(() => new URLSearchParams(appliedSearch), [appliedSearch]);
  function buildSearch(options: { report?: ReportId; status?: string; sort?: ReportSort; direction?: "asc" | "desc"; page?: number } = {}) {
    const value = new URLSearchParams({ report:options.report??report,page:String(options.page??1),pageSize:"25",sort:options.sort??sort,direction:options.direction??direction });
    if(query)value.set("q",query);if(from)value.set("from",from);if(to)value.set("to",to);if(branchId)value.set("branchId",branchId);const selectedStatus=options.status??status;if(selectedStatus)value.set("status",selectedStatus);
    return value;
  }
  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/dev/reporting/reports?${params}`, { cache: "no-store" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || "The report could not be loaded.");
      setResult(body as ReportResult);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "The report could not be loaded."); setResult(null); }
    finally { setLoading(false); }
  }, [params]);
  useEffect(() => { const timer = window.setTimeout(() => { void load(); }, 0); return () => window.clearTimeout(timer); }, [load]);
  function apply(search: string) { setLoading(true);setError("");setAppliedSearch(search); }
  function submit(event: FormEvent) { event.preventDefault(); setPage(1); apply(buildSearch({page:1}).toString()); }
  function reset() { setReport("branches");setQuery("");setFrom("");setTo("");setBranchId("");setStatus("");setSort("occurredAt");setDirection("desc");setPage(1);apply("report=branches&page=1&pageSize=25&sort=occurredAt&direction=desc"); }
  function orderBy(key: ReportSort) { const nextSort=key,nextDirection=sort===key?(direction==="asc"?"desc":"asc"):(key==="occurredAt"?"desc":"asc");setSort(nextSort);setDirection(nextDirection);setPage(1);apply(buildSearch({sort:nextSort,direction:nextDirection,page:1}).toString()); }
  function changePage(next: number) { const safe=Math.max(1,Math.min(totalPages,next));setPage(safe);apply(buildSearch({page:safe}).toString()); }
  function changeReport(next: ReportId) { setReport(next);setStatus("");setPage(1);apply(buildSearch({report:next,status:"",page:1}).toString()); }
  const exportParams = new URLSearchParams(params); exportParams.delete("page"); exportParams.delete("pageSize"); exportParams.set("format", "csv");
  const totalPages = result ? Math.max(1, Math.ceil(result.total / result.pageSize)) : 1;
  return <section className="reporting-workspace" aria-labelledby="reporting-title">
    <header className="reporting-heading"><div><p className="eyebrow">Head office · local reports</p><h2 id="reporting-title">{reportLabels[report]}</h2><p>Reports use persisted local administration and governance records. They do not contain sales, customer or inventory activity.</p></div>{result && result.total > 0 ? <a className="button button--secondary" href={`/api/dev/reporting/reports?${exportParams}`}>Export CSV</a> : null}</header>
    <form className="reporting-filters" onSubmit={submit}>
      <label>Report<select value={report} onChange={event => changeReport(event.target.value as ReportId)} aria-label="Report type">{reportIds.map(id => <option key={id} value={id}>{reportLabels[id]}</option>)}</select></label>
      <label>Search<input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search this report" maxLength={120} /></label>
      <label>From<input type="date" value={from} onChange={event => setFrom(event.target.value)} /></label>
      <label>To<input type="date" value={to} onChange={event => setTo(event.target.value)} /></label>
      <label>Branch<select value={branchId} onChange={event => setBranchId(event.target.value)}><option value="">All authorized branches</option>{branches.map(branch => <option value={branch.id} key={branch.id}>{branch.displayName}</option>)}</select></label>
      <label>Status<select value={status} onChange={event => setStatus(event.target.value)}><option value="">All statuses</option>{(statusOptions[report] ?? []).map(value => <option key={value} value={value}>{value.replaceAll("_", " ")}</option>)}</select></label>
      <div className="reporting-filter-actions"><button className="button button--primary" type="submit">Apply filters</button><button className="button button--quiet" type="button" onClick={reset}>Reset</button></div>
    </form>
    <div className="reporting-definition"><strong>Definition</strong><span>{reportDefinition(report)}</span>{result ? <small>{result.total} records · generated {new Date(result.generatedAt).toLocaleString("en-ZA", { dateStyle:"medium", timeStyle:"short", timeZone:"UTC" })} UTC</small> : null}</div>
    {loading ? <p className="reporting-state" role="status">Loading report…</p> : error ? <div className="reporting-state reporting-state--error" role="alert"><p>{error}</p><button className="button button--secondary" type="button" onClick={() => void load()}>Retry</button></div> : !result?.rows.length ? <div className="reporting-state"><strong>No matching records</strong><p>Try changing or resetting the filters. Empty results represent the current local database.</p></div> : <>
      <div className="reporting-table-wrap"><table className="reporting-table"><thead><tr><th><button type="button" onClick={() => orderBy("title")}>Record</button></th><th><button type="button" onClick={() => orderBy("branchName")}>Branch</button></th><th><button type="button" onClick={() => orderBy("status")}>Status</button></th><th><button type="button" onClick={() => orderBy("occurredAt")}>Date</button></th><th>Detail</th></tr></thead><tbody>{result.rows.map(row => <tr key={row.id}><td data-label="Record"><details><summary>{row.title}</summary><p>{row.detail || "No additional record detail."}</p><small>Record ID: {row.id}</small></details></td><td data-label="Branch">{row.branchName}</td><td data-label="Status"><span className="reporting-status">{row.status.replaceAll("_", " ")}</span></td><td data-label="Date">{row.occurredAt ? new Date(row.occurredAt).toLocaleDateString("en-ZA", { dateStyle:"medium", timeZone:"UTC" }) : "Not recorded"}</td><td data-label="Detail">{row.detail || "—"}</td></tr>)}</tbody></table></div>
      <nav className="reporting-pagination" aria-label="Report pages"><button className="button button--secondary" type="button" disabled={page <= 1} onClick={() => changePage(page-1)}>Previous</button><span>Page {page} of {totalPages}</span><button className="button button--secondary" type="button" disabled={page >= totalPages} onClick={() => changePage(page+1)}>Next</button></nav>
    </>}
  </section>;
}

function reportDefinition(report: ReportId): string {
  const definitions: Record<ReportId,string> = {
    branches:"Configured branch profiles and their administrative active/inactive setting.", staff:"Non-archived staff profiles with each current branch assignment; an unassigned staff profile appears once.", accounts:"Local identities and their current active/disabled state; branch filtering is based on current staff assignments.", content:"Append-only internal content revision events.", media:"Non-archived internal assets, current review state and recorded provenance.", reviews:"Append-only internal governance review events.", compliance:"Internal governance register records and their local workflow state. This is not a legal compliance determination.", deadlines:"Each recorded review date or expiry date is a separate row; blank dates are excluded.", audit:"Recent local administration, access, content, media and governance activity events.", "product-information":"Unpublished internal product information records, their internal review state, information gaps, and administrative branch associations. Associations do not represent availability, stock, allocation or sale eligibility.",
  };
  return definitions[report];
}
