import Link from "next/link";
import { Greeting, TodayLabel } from "@/components/HomeGreeting";
import { requireUser } from "@/lib/auth";
import { getHomeProjects, getHomeStats, getMyTaskCounts, getMyTasks, type TaskFilter } from "@/lib/myTasks";
import { getSidebarData } from "@/lib/nav";
import { dateRange, STATUS_LABEL } from "@/lib/tasks";

const TABS: { key: Exclude<TaskFilter, "all">; label: string }[] = [
  { key: "upcoming", label: "Upcoming" },
  { key: "overdue", label: "Overdue" },
  { key: "completed", label: "Completed" },
];

// Home: My tasks and Projects, laid out like the reference design.
export default async function HomePage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const user = await requireUser();
  const { tab } = await searchParams;
  const filter: Exclude<TaskFilter, "all"> = tab === "overdue" || tab === "completed" ? tab : "upcoming";

  const [tasks, counts, projects, stats, { workspaces }] = await Promise.all([
    getMyTasks(user.id, filter, 10),
    getMyTaskCounts(user.id),
    getHomeProjects(user.id, 8),
    getHomeStats(user.id),
    getSidebarData(user.id),
  ]);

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
          {/* Placeholders from the reference layout. They are not wired up yet. */}
          <span className="stat-pill" aria-hidden="true">
            My week <span className="chev">▾</span>
          </span>
          <span className="stat">✓ {counts.completed} tasks completed</span>
          <span className="stat">👥 {stats.collaborators} collaborators</span>
          <span className="stat-pill" aria-hidden="true">
            + Add widgets
          </span>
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
                href={t.key === "upcoming" ? "/app" : `/app?tab=${t.key}`}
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
                  <svg className="check-ring" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                    <circle cx="12" cy="12" r="9" />
                    {t.status === "done" && <path d="M8 12l3 3 5-6" strokeLinecap="round" strokeLinejoin="round" />}
                  </svg>
                  <Link href={`/w/${t.workspace_id}/p/${t.project_id}`} className="task-title" title={STATUS_LABEL[t.status]}>
                    {t.title}
                  </Link>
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
                <li key={p.id}>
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
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}
