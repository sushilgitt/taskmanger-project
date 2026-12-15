import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getProjectRollup } from "@/lib/projects";
import { getSidebarData } from "@/lib/nav";
import { ProjectMenu } from "@/components/ProjectMenu";

// Projects you can open, grouped by workspace, with a shortcut to create one in each.
export default async function ProjectsPage() {
  const user = await requireUser();
  const [projects, { workspaces }] = await Promise.all([getProjectRollup(user.id), getSidebarData(user.id)]);

  return (
    <main className="container">
      <h1>Projects</h1>
      <p className="muted">Every project you can open, across your workspaces.</p>

      {workspaces.length === 0 && <p className="muted">Create a workspace first, then add projects to it.</p>}

      {workspaces.map((w) => {
        const list = projects.filter((p) => p.workspace_id === w.id);
        return (
          <section key={w.id} className="card group-card">
            <div className="dash-head">
              <h2>
                {w.name} <span className="muted small">{w.role}</span>
              </h2>
              <Link href={`/w/${w.id}#new-project`} className="small">
                + New project
              </Link>
            </div>
            {list.length === 0 ? (
              <p className="muted dash-empty">No projects you can open in this workspace yet.</p>
            ) : (
              <ul className="dash-list">
                {list.map((p) => (
                  <li key={p.id} className="dash-row">
                    <span className="project-icon" aria-hidden="true">
                      {p.name.trim().charAt(0).toUpperCase() || "P"}
                    </span>
                    <span className="dash-main">
                      <Link href={`/w/${w.id}/p/${p.id}`} className="dash-project-name">
                        {p.name}
                      </Link>
                      <span className="muted small">
                        {p.total} {p.total === 1 ? "task" : "tasks"}
                      </span>
                    </span>
                    <ProjectMenu
                      workspaceId={w.id}
                      projectId={p.id}
                      name={p.name}
                      isOwner={w.role === "owner"}
                    />
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </main>
  );
}
