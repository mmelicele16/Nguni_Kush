interface WorkspaceEmptyStateProps {
  title: string;
  description: string;
  detail?: string;
}

export function WorkspaceEmptyState({ title, description, detail }: WorkspaceEmptyStateProps) {
  return (
    <section className="workspace-empty" aria-labelledby="workspace-empty-title">
      <span className="workspace-empty__rule" aria-hidden="true" />
      <h2 id="workspace-empty-title">{title}</h2>
      <p>{description}</p>
      {detail ? <p className="workspace-empty__detail">{detail}</p> : null}
    </section>
  );
}
