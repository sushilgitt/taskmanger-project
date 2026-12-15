import Link from "next/link";
import { CreateWorkspaceForm } from "@/components/TaskForms";
import { requireUser } from "@/lib/auth";
import { getHomeProjects, getMyTaskCounts, getMyTasks, type TaskFilter } from "@/lib/myTasks";
import { getSidebarData } from "@/lib/nav";
import { STATUS_LABEL, timeline } from "@/lib/tasks";

const TABS: { key: Exclude<TaskFilter, "all">; label: string }[] = [
  { key: "upcoming", label: "Upcoming" },
  { key: "overdue", label: "Overdue" },
  { key: "completed", label: "Completed" },
];

// Home: a dashboard with the user's tasks and projects, plus their workspaces.
export default async function HomePage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const user = await requireUser();
  const { tab } = await searchParams;
  const filter: Exclude<TaskFilter, "all"> = tab === "overdue" || tab === "completed" ? tab : "upcoming";

  const [tasks, counts, projects, { workspaces }] = await Promise.all([
    getMyTasks(user.id, filter, 10),
    getMyTaskCounts(user.id),
    getHomeProjects(user.id, 8),
    getSidebarData(user.id),
  ]);

  const firstName = user.name.trim().split(/\s+/)[0] || user.name;

  return (
    <main className="container">
      <header className="home-header">
        <div>
          <h1>Welcome back, {firstName}</h1>
          <p className="muted">
            {counts.upcoming} upcoming · {counts.overdue} overdue · {counts.completed} completed
          </p>
        </div>
      </header>

      <div className="dash-grid">
        <section className="card dash-card" aria-labelledby="my-tasks-heading">
          <div className="dash-head">
            <h2 id="my-tasks-heading">My tasks</h2>
            <Link href="/my-tasks" className="small">View all</Link>
          </div>

          <div className="dash-tabs" role="tablist">
            {TABS.map((t) => (
              <Link
                key={t.key}
                href={t.key === "upcoming" ? "/app" : `/app?tab=${t.key}`}
                role="tab"
                aria-selected={filter === t.key}
                className={`dash-tab${filter === t.key ? " active" : ""}${t.key === "overdue" && counts.overdue > 0 ? " warn" : ""}`}
              >
                {t.label} <span className="dash-count">{counts[t.key]}</span>
              </Link>
            ))}
          </div>

          {tasks.length === 0 ? (
            <p className="muted dash-empty">
              {filter === "overdue"
                ? "Nothing is overdue. Nice."
                : filter === "completed"
                  ? "No completed tasks yet."
                  : "No upcoming tasks. Tasks assigned to you will show up here."}
            </p>
          ) : (
            <ul className="dash-list">
              {tasks.map((t) => (
                <li key={t.id} className={`dash-row${t.status === "done" ? " done" : ""}`}>
                  <span className={`dot status-${t.status}`} aria-hidden="true" />
                  <span className="dash-main">
                    <strong>{t.title}</strong>
                    <span className="muted small">
                      <Link href={`/w/${t.workspace_id}/p/${t.project_id}`}>{t.project_name}</Link>
                      {" · "}
                      {STATUS_LABEL[t.status]}
                    </span>
                  </span>
                  <span className="dash-when">
                    {t.overdue && <span className="overdue-tag">Overdue</span>}
                    <span className="muted small">{timeline(t)}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card dash-card" aria-labelledby="projects-heading">
          <div className="dash-head">
            <h2 id="projects-heading">Projects</h2>
            {workspaces[0] && (
              <Link href={`/w/${workspaces[0].id}#new-project`} className="small">
                + Create project
              </Link>
            )}
          </div>

          {projects.length === 0 ? (
            <p className="muted dash-empty">
              {workspaces.length === 0
                ? "Create a workspace below, then add your first project."
                : "No projects yet. Create one to get started."}
            </p>
          ) : (
            <ul className="dash-list">
              {projects.map((p) => (
                <li key={p.id} className="dash-row">
                  <span className="project-icon" aria-hidden="true">
                    {p.name.trim().charAt(0).toUpperCase() || "P"}
                  </span>
                  <span className="dash-main">
                    <Link href={`/w/${p.workspace_id}/p/${p.id}`} className="dash-project-name">
                      {p.name}
                    </Link>
                    <span className="muted small">{p.workspace_name}</span>
                  </span>
                  <span className="muted small dash-when">
                    {p.open_tasks} open {p.open_tasks === 1 ? "task" : "tasks"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="card dash-workspaces" aria-labelledby="workspaces-heading">
        <h2 id="workspaces-heading">Your workspaces</h2>
        {workspaces.length === 0 && <p className="muted">No workspaces yet. Create your first one below.</p>}
        <div className="grid">
          {workspaces.map((w) => (
            <Link key={w.id} href={`/w/${w.id}`} className="card link-card">
              <strong>{w.name}</strong>
              <span className="muted">{w.role}</span>
            </Link>
          ))}
        </div>
      </section>

      <div id="new-workspace">
        <CreateWorkspaceForm />
      </div>
    </main>
  );
}
