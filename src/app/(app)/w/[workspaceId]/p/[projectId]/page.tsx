import Link from "next/link";
import { notFound } from "next/navigation";
import { InviteForm } from "@/components/MemberForms";
import { AddProjectMemberForm, RemoveProjectMemberButton } from "@/components/ProjectForms";
import { DeleteProjectForm, RenameProjectForm } from "@/components/ProjectSettingsForms";
import { AssigneeForm, CreateTaskForm, DeleteTaskButton, StatusForm, type Member } from "@/components/TaskForms";
import { TaskDialog } from "@/components/TaskDialog";
import { getAccessibleProject } from "@/lib/access";
import { requireUser } from "@/lib/auth";
import { pool } from "@/lib/db";
import { getWorkspaceRole } from "@/lib/invites";
import { STATUSES, STATUS_LABEL, type Status, type Task } from "@/lib/tasks";

type Person = { id: string; name: string; email: string };

export default async function ProjectPage({
  params,
  searchParams,
}: {
  params: Promise<{ workspaceId: string; projectId: string }>;
  searchParams: Promise<{ view?: string }>;
}) {
  const user = await requireUser();
  const { workspaceId, projectId } = await params;
  const { view } = await searchParams;

  // Access check and project name in one query. Nothing else loads until access is confirmed.
  const project = await getAccessibleProject(projectId, workspaceId, user.id);
  if (!project) notFound();

  const mode = view === "board" ? "board" : "list";
  const base = `/w/${workspaceId}/p/${projectId}`;

  const [role, { rows: tasks }, { rows: team }, { rows: candidates }] = await Promise.all([
    getWorkspaceRole(workspaceId, user.id),
    pool.query<Task>(
      `select t.id, t.title, t.description, t.status,
              t.start_date::text as start_date, t.due_date::text as due_date,
              t.assignee_id, u.name as assignee_name
         from tasks t
         left join users u on u.id = t.assignee_id
        where t.project_id = $1
        order by t.created_at`,
      [projectId],
    ),
    pool.query<Person>(
      `select u.id, u.name, u.email
         from project_members pm join users u on u.id = pm.user_id
        where pm.project_id = $1
        order by u.name`,
      [projectId],
    ),
    pool.query<Person>(
      `select u.id, u.name, u.email
         from workspace_members m join users u on u.id = m.user_id
        where m.workspace_id = $1
          and not exists (select 1 from project_members pm where pm.project_id = $2 and pm.user_id = m.user_id)
        order by u.name`,
      [workspaceId, projectId],
    ),
  ]);

  const members: Member[] = team.map((p) => ({ id: p.id, name: p.name }));
  const isOwner = role === "owner";

  return (
    <main className="container">
      <nav className="crumbs">
        <Link href="/app">Workspaces</Link> / <Link href={`/w/${workspaceId}`}>Projects</Link> /{" "}
        <span>{project.name}</span>
      </nav>

      <div className="toolbar">
        <h1>{project.name}</h1>
        <div className="tabs">
          <Link href={`${base}?view=list`} className={mode === "list" ? "tab active" : "tab"}>
            List
          </Link>
          <Link href={`${base}?view=board`} className={mode === "board" ? "tab active" : "tab"}>
            Board
          </Link>
        </div>
      </div>

      <section className="card team-card" id="team">
        <h2>Team on this project</h2>
        {team.length === 0 ? (
          <p className="muted small">No one is on this project yet.</p>
        ) : (
          <ul className="team-list">
            {team.map((p) => (
              <li key={p.id}>
                <span>
                  <strong>{p.name}</strong> <span className="muted small">{p.email}</span>
                </span>
                <RemoveProjectMemberButton workspaceId={workspaceId} projectId={projectId} userId={p.id} />
              </li>
            ))}
          </ul>
        )}
        <AddProjectMemberForm workspaceId={workspaceId} projectId={projectId} candidates={candidates} />
      </section>

      {isOwner && <InviteForm workspaceId={workspaceId} projectId={projectId} />}

      <CreateTaskForm workspaceId={workspaceId} projectId={projectId} members={members} />

      {mode === "list" ? (
        <ListView tasks={tasks} members={members} workspaceId={workspaceId} projectId={projectId} />
      ) : (
        <BoardView tasks={tasks} members={members} workspaceId={workspaceId} projectId={projectId} />
      )}
      {isOwner && (
        <section id="project-settings" className="project-settings">
          <RenameProjectForm workspaceId={workspaceId} projectId={projectId} currentName={project.name} />
          <DeleteProjectForm workspaceId={workspaceId} projectId={projectId} projectName={project.name} />
        </section>
      )}
    </main>
  );
}

function timeline(task: Task): string {
  if (task.start_date && task.due_date) return `${task.start_date} → ${task.due_date}`;
  if (task.due_date) return `Due ${task.due_date}`;
  if (task.start_date) return `Starts ${task.start_date}`;
  return "—";
}

function ListView({
  tasks,
  members,
  workspaceId,
  projectId,
}: {
  tasks: Task[];
  members: Member[];
  workspaceId: string;
  projectId: string;
}) {
  if (tasks.length === 0) return <p className="muted">No tasks yet.</p>;

  return (
    <div className="card table-wrap">
      <table>
        <thead>
          <tr>
            <th>Task</th>
            <th>Assignee</th>
            <th>Timeline</th>
            <th>Status</th>
            <th aria-label="Actions" />
          </tr>
        </thead>
        <tbody>
          {tasks.map((t) => (
            <tr key={t.id} className={t.status === "done" ? "done" : undefined}>
              <td>
                <TaskDialog workspaceId={workspaceId} projectId={projectId} task={t} members={members} />
                {t.description && <div className="muted small">{t.description}</div>}
              </td>
              <td>
                <AssigneeForm
                  workspaceId={workspaceId}
                  projectId={projectId}
                  taskId={t.id}
                  assigneeId={t.assignee_id}
                  members={members}
                />
              </td>
              <td className="muted">{timeline(t)}</td>
              <td>
                <StatusForm workspaceId={workspaceId} projectId={projectId} taskId={t.id} status={t.status} />
              </td>
              <td>
                <DeleteTaskButton workspaceId={workspaceId} projectId={projectId} taskId={t.id} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function BoardView({
  tasks,
  members,
  workspaceId,
  projectId,
}: {
  tasks: Task[];
  members: Member[];
  workspaceId: string;
  projectId: string;
}) {
  return (
    <div className="board">
      {STATUSES.map((status: Status) => {
        const column = tasks.filter((t) => t.status === status);
        return (
          <section key={status} className="column">
            <h2>
              {STATUS_LABEL[status]} <span className="muted">{column.length}</span>
            </h2>
            {column.map((t) => (
              <article key={t.id} className="card task-card">
                <TaskDialog workspaceId={workspaceId} projectId={projectId} task={t} members={members} />
                {t.description && <p className="muted small">{t.description}</p>}
                <p className="muted small">{t.assignee_name ? `Assigned to ${t.assignee_name}` : "Unassigned"}</p>
                <p className="muted small">{timeline(t)}</p>
                <div className="task-actions">
                  <StatusForm workspaceId={workspaceId} projectId={projectId} taskId={t.id} status={t.status} />
                  <DeleteTaskButton workspaceId={workspaceId} projectId={projectId} taskId={t.id} />
                </div>
              </article>
            ))}
          </section>
        );
      })}
    </div>
  );
}
