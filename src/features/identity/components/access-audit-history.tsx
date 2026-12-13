import { listAccessHistory } from "../server/staff-service";

export async function AccessAuditHistory() {
  const events = await listAccessHistory();
  return <section className="governance-audit" aria-labelledby="access-audit-heading"><h2 id="access-audit-heading">Access and sensitive export history</h2>{events.length ? <div className="governance-audit__list">{events.map((event,index) => <article key={`${String(event.id)}-${index}`}><div><strong>{String(event.action).replaceAll("."," · ")}</strong><p>{String(event.actor_name ?? "Local system")}{event.subject_name ? ` · ${String(event.subject_name)}` : ""}{event.branch_id ? ` · ${String(event.branch_id)}` : ""}</p>{event.details_json ? <details><summary>Event details</summary><pre>{String(event.details_json)}</pre></details> : null}</div><time dateTime={String(event.occurred_at)}>{new Date(String(event.occurred_at)).toLocaleString("en-ZA",{dateStyle:"medium",timeStyle:"short"})}</time></article>)}</div> : <p>No local access or export events have been recorded.</p>}</section>;
}
