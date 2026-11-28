export function WorkspaceLoading({ label = "Loading workspace preview" }: { label?: string }) {
  return (
    <main className="workspace-loading" aria-busy="true">
      <p role="status">{label}</p>
      <div className="workspace-loading__line" aria-hidden="true" />
    </main>
  );
}
