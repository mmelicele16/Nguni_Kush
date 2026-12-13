"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { SafeLocalAdministrationOverview } from "../server/local-administration";

interface SafeAuditEvent {
  readonly id: number;
  readonly action: string;
  readonly actor: string;
  readonly subject: string | null;
  readonly branch: string | null;
  readonly occurredAt: string;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
}

export function LocalAdministrationTools({ overview, events }: { overview: SafeLocalAdministrationOverview; events: readonly SafeAuditEvent[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function verifyAndSeedFixtures() {
    setBusy(true);
    setMessage("");
    try {
      const csrf = decodeURIComponent(document.cookie.split("; ").find((part) => part.startsWith("nguni_dev_csrf="))?.split("=")[1] ?? "");
      const response = await fetch("/api/dev/admin/dataset/seed", {
        method: "POST",
        credentials: "include",
        headers: { "X-CSRF-Token": csrf },
      });
      const result = await response.json() as { message?: string };
      if (!response.ok) throw new Error(result.message ?? "The local dataset could not be checked.");
      setMessage(result.message ?? "Development fixtures checked. Existing edits were preserved.");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The local dataset could not be checked.");
    } finally {
      setBusy(false);
    }
  }

  return <>
    <section id="system-configuration" aria-labelledby="system-configuration-heading">
      <h2 id="system-configuration-heading">System configuration</h2>
      <p>Safe local runtime summary. Secrets, environment values and protected paths are never displayed here.</p>
      <dl className="admin-diagnostics-grid">
        <div><dt>Application version</dt><dd>{overview.applicationVersion}</dd></div>
        <div><dt>Runtime</dt><dd>{overview.runtime === "development" ? "Local development" : overview.runtime === "client-demo" ? "Hosted client demo (synthetic)" : "Unavailable"}</dd></div>
        <div><dt>Data adapter</dt><dd>{overview.database.engine} · local file</dd></div>
        <div><dt>Schema version</dt><dd>{overview.database.schemaVersion} · {overview.database.status === "current" ? "migrations current" : `${overview.database.migrationsPending} pending`}</dd></div>
        <div><dt>Latest migration</dt><dd>{overview.database.latestMigration}</dd></div>
        <div><dt>Database storage</dt><dd>{formatBytes(overview.database.databaseSizeBytes)}</dd></div>
        <div><dt>Protected media storage</dt><dd>{formatBytes(overview.localMediaSizeBytes)}</dd></div>
      </dl>
      <h3>Commercial capability gates</h3>
      <ul className="admin-gate-list">{overview.commercialGates.map((gate) => <li key={gate.id}><span>{gate.label}</span><strong aria-label={`${gate.label}: disabled`}>Disabled</strong></li>)}</ul>
      <p className="admin-safe-note">Local SQLite is active. Hosted databases and external services are not configured from this console.</p>
    </section>

    <section id="development-dataset" aria-labelledby="development-dataset-heading">
      <div className="admin-section-heading"><div><h2 id="development-dataset-heading">Development dataset</h2><p>Counts are local synthetic records, not business data or actual stock.</p></div><button className="button-secondary" type="button" disabled={busy} onClick={() => void verifyAndSeedFixtures()}>{busy ? "Checking…" : "Verify / seed fixtures"}</button></div>
      {message ? <p role="status" className="local-auth-message">{message}</p> : null}
      <dl className="admin-diagnostics-grid admin-diagnostics-grid--dataset">
        <div><dt>Branch placeholders</dt><dd>{overview.dataset.branches}</dd></div>
        <div><dt>Local accounts</dt><dd>{overview.dataset.localAccounts}</dd></div>
        <div><dt>Staff records</dt><dd>{overview.dataset.staffRecords}</dd></div>
        <div><dt>Neutral merchandise fixtures</dt><dd>{overview.dataset.neutralMerchandise}</dd></div>
        <div><dt>Informational carousel fixtures</dt><dd>{overview.dataset.heroSlides}</dd></div>
        <div><dt>Simulated test orders</dt><dd>{overview.dataset.testOrders}</dd></div>
        <div><dt>Inventory movement records</dt><dd>{overview.dataset.inventoryMovements}</dd></div>
      </dl>
      <p className="admin-safe-note">Fixture verification is idempotent: it adds missing seed records and preserves saved records, stock adjustments, orders and account passwords. It cannot clear or reset local data.</p>
    </section>

    <section id="administration-audit" aria-labelledby="administration-audit-heading">
      <h2 id="administration-audit-heading">Administration audit history</h2>
      <p>Recent local identity, permission and security events. Event detail payloads and credentials are omitted.</p>
      {events.length ? <div className="admin-audit-table-wrap"><table className="admin-audit-table"><thead><tr><th scope="col">When</th><th scope="col">Action</th><th scope="col">Actor</th><th scope="col">Subject</th><th scope="col">Branch scope</th></tr></thead><tbody>{events.map((event) => <tr key={event.id}><td><time dateTime={event.occurredAt}>{new Date(event.occurredAt).toLocaleString("en-ZA", { dateStyle: "medium", timeStyle: "short" })}</time></td><td>{event.action.replaceAll(".", " · ")}</td><td>{event.actor}</td><td>{event.subject ?? "—"}</td><td>{event.branch ?? "Organisation / account"}</td></tr>)}</tbody></table></div> : <p className="admin-safe-note">No local administration events have been recorded.</p>}
    </section>
  </>;
}
