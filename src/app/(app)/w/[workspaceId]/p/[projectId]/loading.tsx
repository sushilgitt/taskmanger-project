// Shown instantly while the project's tasks and team load, so navigation feels immediate.
export default function ProjectLoading() {
  return (
    <main className="container" aria-busy="true" aria-live="polite">
      <div className="skeleton skeleton-line skeleton-title" />
      <div className="skeleton skeleton-card" />
      <div className="skeleton skeleton-card" />
      <div className="skeleton skeleton-table" />
    </main>
  );
}
