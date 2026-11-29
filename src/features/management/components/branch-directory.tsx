"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { AppIcon } from "@/components/app-icon";
import type { ManagedBranch } from "@/features/management/domain/models";

export function BranchDirectory({ branches }: { branches: readonly ManagedBranch[] }) {
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    return branches.filter((branch) => !needle || `${branch.displayName} ${branch.address} ${branch.contactName} ${branch.administrativeStatus}`.toLocaleLowerCase().includes(needle));
  }, [branches, query]);

  return <section className="directory-section" aria-label="Development branch directory">
    <label className="directory-search">Search branches<input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Name, address or status" /></label>
    <p className="directory-count" role="status">{filtered.length} of {branches.length} development branches</p>
    {filtered.length ? <>
      <div className="workspace-table-wrap directory-table"><table className="workspace-table"><thead><tr><th scope="col">Branch</th><th scope="col">Administrative status</th><th scope="col">Address</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead><tbody>{filtered.map((branch) => <tr key={branch.id}><th scope="row"><span className="directory-branch-name">{branch.displayName}</span><span className="directory-branch-subtitle">Development placeholder</span></th><td><span className={`status-label ${branch.administrativeStatus === "inactive" ? "status-label--disabled" : ""}`}>{branch.administrativeStatus === "active" ? "Active in workspace" : "Inactive in workspace"}</span></td><td>{branch.address || "Not configured"}</td><td><Link className="table-link" href={`/head-office/branches/${branch.id}`} prefetch={false} aria-label={`Open ${branch.displayName} details`}>View and edit <span aria-hidden="true">→</span></Link></td></tr>)}</tbody></table></div>
      <ul className="directory-cards" aria-label="Branch records">{filtered.map((branch) => <li key={branch.id} className="directory-card"><div className="directory-card__heading"><div><span className="directory-card__eyebrow">Development placeholder</span><h3>{branch.displayName}</h3></div><span className={`directory-card__status ${branch.administrativeStatus === "inactive" ? "directory-card__status--inactive" : ""}`}>{branch.administrativeStatus === "active" ? "Active" : "Inactive"}</span></div><dl><div><dt>Address</dt><dd>{branch.address || "Not configured"}</dd></div><div><dt>Branch status</dt><dd>{branch.administrativeStatus === "active" ? "Active in local workspace" : "Inactive in local workspace"}</dd></div></dl><Link href={`/head-office/branches/${branch.id}`} aria-label={`Open ${branch.displayName} details`}>View branch details<AppIcon name="arrow" /></Link></li>)}</ul>
    </> : <p className="directory-no-results">No branches match “{query}”. Clear the search to see all placeholders.</p>}
    <p className="workspace-table__caption">Placeholder records only. Administrative status does not indicate legal permission or activate commercial features.</p>
  </section>;
}
