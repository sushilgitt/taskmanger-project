import Link from "next/link";
import { Greeting, TodayLabel } from "@/components/HomeGreeting";
import { ProjectMenu } from "@/components/ProjectMenu";
import { TaskCheck } from "@/components/TaskCheck";
import { TaskDialog } from "@/components/TaskDialog";
import { requireUser } from "@/lib/auth";
import {
  getHomeProjects,
  getHomeStats,
  getMembersByProject,
  getMyTaskCounts,
  getMyTasks,
  type TaskFilter,
} from "@/lib/myTasks";
import { getSidebarData } from "@/lib/nav";
import { getProjectRollup } from "@/lib/projects";
import { AddWidgetsMenu } from "@/components/AddWidgetsMenu";
import { HOME_WIDGETS, readHomeWidgets } from "@/lib/widgets";
import { dateRange, STATUS_LABEL } from "@/lib/tasks";

const TABS: { key: Exclude<TaskFilter, "all">; label: string }[] = [
  { key: "upcoming", label: "Upcoming" },
  { key: "overdue", label: "Overdue" },
  { key: "completed", label: "Completed" },
];

// "My week" = tasks due in the next 7 days. "all" = no date limit.
function homeHref(tab: string, range: "week" | "all"): string {
  const q = new URLSearchParams();
  if (tab !== "upcoming") q.set("tab", tab);
  if (range === "all") q.set("range", "all");
  const query = q.toString();
  return query ? `/app?${query}` : "/app";
}

// Home: My tasks and Projects, laid out like the reference design.
export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; range?: string }>;
}) {
  const user = await requireUser();
  const { tab, range: rangeParam } = await searchParams;
  const filter: Exclude<TaskFilter, "all"> = tab === "overdue" || tab === "completed" ? tab : "upcoming";
  const range: "week" | "all" = rangeParam === "all" ? "all" : "week";
  const weekOnly = range === "week";

  const [tasks, counts, projects, stats, { workspaces }, enabled, rollup] = await Promise.all([
    getMyTasks(user.id, filter, 10, weekOnly),
    getMyTaskCounts(user.id, weekOnly),
    getHomeProjects(user.id, 8),
    getHomeStats(user.id),
    getSidebarData(user.id),
    readHomeWidgets(),
    getProjectRollup(user.id),
  ]);
  // Project members for the task dialog's assignee list.
  const membersByProject = await getMembersByProject(tasks.map((t) => t.project_id));

  const firstName = user.name.trim().split(/\s+/)[0] || user.name;
  const firstProject = projects[0];
  const createTaskHref = firstProject ? `/w/${firstProject.workspace_id}/p/${firstProject.id}` : "/projects";
  const createProjectHref = workspaces[0] ? `/w/${workspaces[0].id}#new-project` : "/workspaces#new-workspace";

  return (
    <main className="container home">
      <header className="home-top">
        <div>
          <p className="home-date">
            <TodayLabel />
          </p>
          <h1 className="home-greeting">
            <Greeting name={firstName} />
          </h1>
        </div>
        <div className="home-stats">
          <details className="menu">
            <summary className="stat-pill">
              {weekOnly ? "My week" : "All tasks"} <span className="chev">▾</span>
            </summary>
            <div className="menu-panel" role="menu">
              <Link href={homeHref(filter, "week")} role="menuitem">
                {weekOnly ? "✓ " : ""}My week (due in 7 days)
              </Link>
              <Link href={homeHref(filter, "all")} role="menuitem">
                {weekOnly ? "" : "✓ "}All my tasks
              </Link>
            </div>
          </details>
          <span className="stat">✓ {counts.completed} tasks completed</span>
          <span className="stat">👥 {stats.collaborators} collaborators</span>
          <AddWidgetsMenu enabled={enabled} options={[...HOME_WIDGETS]} />
        </div>
      </header>

      <div className="home-grid">
        <section className="home-card" aria-labelledby="my-tasks-heading">
          <div className="home-card-head">
            <div className="home-card-title">
              <span className="user-chip" aria-hidden="true">
                {firstName.charAt(0).toUpperCase()}
              </span>
              <h2 id="my-tasks-heading">My tasks</h2>
              <span className="lock" aria-hidden="true">🔒</span>
            </div>
            <details className="menu card-menu">
              <summary className="more" aria-label="My tasks options">
                ⋯
              </summary>
              <div className="menu-panel" role="menu">
                <Link href="/my-tasks" role="menuitem">
                  View all my tasks
                </Link>
                <Link href="/app" role="menuitem">
                  Show upcoming
                </Link>
                <Link href="/app?tab=overdue" role="menuitem">
                  Show overdue
                </Link>
                <Link href="/app?tab=completed" role="menuitem">
                  Show completed
                </Link>
                <Link href={createTaskHref} role="menuitem">
                  Create task
                </Link>
              </div>
            </details>
          </div>

          <div className="home-tabs" role="tablist">
            {TABS.map((t) => (
              <Link
                key={t.key}
                href={homeHref(t.key, range)}
                role="tab"
                aria-selected={filter === t.key}
                className={`home-tab${filter === t.key ? " active" : ""}`}
              >
                {t.label}
              </Link>
            ))}
          </div>

          <Link href={createTaskHref} className="create-line">
            <span className="plus" aria-hidden="true">+</span> Create task
          </Link>

          {tasks.length === 0 ? (
            <p className="home-empty">
              {filter === "overdue"
                ? "Nothing is overdue."
                : filter === "completed"
                  ? "No completed tasks yet."
                  : "No upcoming tasks. Tasks assigned to you will show here."}
            </p>
          ) : (
            <ul className="task-lines">
              {tasks.map((t) => (
                <li key={t.id} className={`task-line${t.status === "done" ? " done" : ""}`}>
                  <TaskCheck
                    workspaceId={t.workspace_id}
                    projectId={t.project_id}
                    taskId={t.id}
                    done={t.status === "done"}
                    title={t.title}
                  />
                  <span className="task-title" title={STATUS_LABEL[t.status]}>
                    <TaskDialog
                      workspaceId={t.workspace_id}
                      projectId={t.project_id}
                      task={t}
                      members={membersByProject.get(t.project_id) ?? []}
                      context={`${t.project_name} · ${t.workspace_name}`}
                    />
                  </span>
                  {t.overdue && <span className="overdue-tag">Overdue</span>}
                  <span className="assignee-chip">
                    <span className="chip-dot" aria-hidden="true" />
                    {user.name}
                  </span>
                  <span className="task-dates">{dateRange(t)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="home-card" aria-labelledby="projects-heading">
          <div className="home-card-head">
            <div className="home-card-title">
              <h2 id="projects-heading">Projects</h2>
              <span className="recents" aria-hidden="true">
                Recents <span className="chev">▾</span>
              </span>
            </div>
            <details className="menu card-menu">
              <summary className="more" aria-label="Projects options">
                ⋯
              </summary>
              <div className="menu-panel" role="menu">
                <Link href="/projects" role="menuitem">
                  View all projects
                </Link>
                <Link href={createProjectHref} role="menuitem">
                  Create project
                </Link>
                <Link href="/portfolios" role="menuitem">
                  View portfolios
                </Link>
              </div>
            </details>
          </div>

          <Link href={createProjectHref} className="create-project">
            <span className="create-project-box" aria-hidden="true">+</span>
            <span>Create project</span>
          </Link>

          {projects.length === 0 ? (
            <p className="home-empty">No projects yet. Create one to get started.</p>
          ) : (
            <ul className="project-lines">
              {projects.map((p) => (
                <li key={p.id} className="project-row">
                  <Link href={`/w/${p.workspace_id}/p/${p.id}`} className="project-line">
                    <span className="project-glyph" aria-hidden="true">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                        <path d="M9 6h11M9 12h11M9 18h11" />
                        <circle cx="4.5" cy="6" r="1" />
                        <circle cx="4.5" cy="12" r="1" />
                        <circle cx="4.5" cy="18" r="1" />
                      </svg>
                    </span>
                    <span className="project-text">
                      <strong>{p.name}</strong>
                      <span className="muted small">
                        {p.due_soon > 0
                          ? `${p.due_soon} ${p.due_soon === 1 ? "task" : "tasks"} due soon`
                          : `${p.open_tasks} open ${p.open_tasks === 1 ? "task" : "tasks"}`}
                      </span>
                    </span>
                  </Link>
                  <ProjectMenu
                    workspaceId={p.workspace_id}
                    projectId={p.id}
                    name={p.name}
                    isOwner={workspaces.find((w) => w.id === p.workspace_id)?.role === "owner"}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {enabled.length > 0 && (
        <div className="home-grid home-extra">
          {enabled.includes("workspaces") && (
            <section className="home-card" aria-labelledby="ws-widget-heading">
              <div className="home-card-head">
                <div className="home-card-title">
                  <h2 id="ws-widget-heading">Your workspaces</h2>
                </div>
                <Link href="/workspaces" className="more" aria-label="All workspaces">
                  ⋯
                </Link>
              </div>
              {workspaces.length === 0 ? (
                <p className="home-empty">No workspaces yet. Create one from the Workspaces page.</p>
              ) : (
                <ul className="project-lines">
                  {workspaces.map((w) => (
                    <li key={w.id}>
                      <Link href={`/w/${w.id}`} className="project-line">
                        <span className="project-glyph" aria-hidden="true">
                          {w.name.charAt(0).toUpperCase()}
                        </span>
                        <span className="project-text">
                          <strong>{w.name}</strong>
                          <span className="muted small">{w.role}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {enabled.includes("portfolio") && (
            <section className="home-card" aria-labelledby="pf-widget-heading">
              <div className="home-card-head">
                <div className="home-card-title">
                  <h2 id="pf-widget-heading">Portfolio progress</h2>
                </div>
                <Link href="/portfolios" className="more" aria-label="View portfolios">
                  ⋯
                </Link>
              </div>
              {rollup.length === 0 ? (
                <p className="home-empty">No projects yet.</p>
              ) : (
                workspaces.map((w) => {
                  const list = rollup.filter((p) => p.workspace_id === w.id);
                  if (list.length === 0) return null;
                  const total = list.reduce((n, p) => n + p.total, 0);
                  const done = list.reduce((n, p) => n + p.done, 0);
                  const pct = total === 0 ? 0 : Math.round((done / total) * 100);
                  return (
                    <div key={w.id} className="portfolio-mini">
                      <div className="portfolio-mini-head">
                        <Link href={`/w/${w.id}`}>{w.name}</Link>
                        <span className="muted small">
                          {done}/{total} · {pct}%
                        </span>
                      </div>
                      <div className="progress" aria-label={`${pct}% complete`}>
                        <span style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })
              )}
            </section>
          )}
        </div>
      )}
    </main>
  );
}
