// Shown instantly while the workspace's projects load.
export default function WorkspaceLoading() {
  return (
    <main className="container" aria-busy="true" aria-live="polite">
      <div className="skeleton skeleton-line skeleton-title" />
      <div className="grid">
        <div className="skeleton skeleton-card" />
        <div className="skeleton skeleton-card" />
        <div className="skeleton skeleton-card" />
      </div>
    </main>
  );
}
