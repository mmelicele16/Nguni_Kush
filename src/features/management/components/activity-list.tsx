import type { LocalAuditEvent } from "@/features/management/domain/models";

export function ActivityList({ events }: { events: readonly LocalAuditEvent[] }) {
  if (!events.length) return <div className="workspace-empty"><p className="workspace-empty__eyebrow">Local audit log</p><h2>No changes recorded yet</h2><p>Saved organisation or branch edits will appear here. This history is local development data.</p></div>;
  return <ol className="activity-list">{events.map((event) => <li key={event.id} className="activity-item"><div className="activity-item__heading"><strong>{activityLabel(event)}</strong><time dateTime={event.occurredAt}>{new Date(event.occurredAt).toLocaleString()}</time></div><p>{Object.keys(event.changes).map((field) => field.replace(/[A-Z]/g, (letter) => ` ${letter.toLowerCase()}`)).join(", ")}</p><small>{event.actor} · local development only</small></li>)}</ol>;
}

function activityLabel(event: LocalAuditEvent): string {
  if (event.action === "updated") {
    return event.scope === "organization" ? "Organisation updated" : `Branch updated · ${event.targetId.replace("development-branch-", "Branch ")}`;
  }
  const labels: Record<string, string> = {
    "organization.updated": "Organisation updated",
    "content.category_created": "Internal category created",
    "content.category_updated": "Internal category updated",
    "content.category_archived": "Internal category archived",
    "content.category_restored": "Internal category restored",
    "content.created": "Internal draft created",
    "content.updated": "Internal draft updated",
    "content.archived": "Internal draft archived",
    "content.restored": "Internal draft restored",
    "media.uploaded": "Internal image uploaded",
    "media.metadata_updated": "Internal image metadata updated",
    "media.reviewed": "Internal image reviewed",
    "media.archived": "Internal image archived",
    "media.restored": "Internal image restored",
  };
  if (event.action === "branch.updated") return `Branch updated · ${event.targetId.replace("development-branch-", "Branch ")}`;
  return labels[event.action] ?? "Local record updated";
}
