import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getProjectRollup } from "@/lib/projects";
import { getSidebarData } from "@/lib/nav";

// Portfolios: each workspace as a portfolio, with progress across its projects.
export default async function PortfoliosPage() {
  const user = await requireUser();
  const [projects, { workspaces }] = await Promise.all([getProjectRollup(user.id), getSidebarData(user.id)]);

  return (
    <main className="container">
      <h1>Portfolios</h1>
      <p className="muted">Track progress across the projects in each workspace.</p>

      {workspaces.length === 0 && <p className="muted">No portfolios yet. Create a workspace to start one.</p>}

      {workspaces.map((w) => {
        const list = projects.filter((p) => p.workspace_id === w.id);
        const total = list.reduce((n, p) => n + p.total, 0);
        const done = list.reduce((n, p) => n + p.done, 0);
        const pct = total === 0 ? 0 : Math.round((done / total) * 100);
        return (
          <section key={w.id} className="card group-card">
            <div className="dash-head">
              <h2>
                <Link href={`/w/${w.id}`}>{w.name}</Link>
              </h2>
              <span className="muted small">
                {done} of {total} tasks done ({pct}%)
              </span>
            </div>
            <div className="progress" aria-label={`${pct}% complete`}>
              <span style={{ width: `${pct}%` }} />
            </div>

            {list.length === 0 ? (
              <p className="muted dash-empty">No projects in this portfolio yet.</p>
            ) : (
              <ul className="dash-list">
                {list.map((p) => {
                  const ppct = p.total === 0 ? 0 : Math.round((p.done / p.total) * 100);
                  return (
                    <li key={p.id} className="dash-row portfolio-row">
                      <Link href={`/w/${w.id}/p/${p.id}`} className="dash-project-name">
                        {p.name}
                      </Link>
                      <div className="progress small-progress" aria-label={`${ppct}% complete`}>
                        <span style={{ width: `${ppct}%` }} />
                      </div>
                      <span className="muted small dash-when">
                        {p.done}/{p.total} · {ppct}%
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        );
      })}
    </main>
  );
}
