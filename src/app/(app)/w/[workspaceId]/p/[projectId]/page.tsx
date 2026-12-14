import Link from "next/link";
import { notFound } from "next/navigation";
import { createTask, deleteTask, updateTaskStatus } from "@/app/actions";
import { canAccessProject } from "@/lib/access";
import { requireUser } from "@/lib/auth";
import { pool } from "@/lib/db";
import { STATUSES, STATUS_LABEL, type Status, type Task } from "@/lib/tasks";

type Params = Promise<{ workspaceId: string; projectId: string }>;

export default async function ProjectPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: Promise<{ view?: string }>;
}) {
  const user = await requireUser();
  const { workspaceId, projectId } = await params;
  const { view } = await searchParams;

  if (!(await canAccessProject(projectId, workspaceId, user.id))) notFound();

  const mode = view === "board" ? "board" : "list";
  const base = `/w/${workspaceId}/p/${projectId}`;

  const [{ rows: [project] }, { rows: tasks }] = await Promise.all([
    pool.query<{ name: string }>("select name from projects where id = $1", [projectId]),
    pool.query<Task>(
      `select id, title, description, status, due_date::text as due_date
         from tasks
        where project_id = $1
        order by created_at`,
      [projectId],
    ),
  ]);

  const addTask = createTask.bind(null, workspaceId, projectId);

  return (
    <main className="container">
      <nav className="crumbs">
        <Link href="/app">Workspaces</Link> /{" "}
        <Link href={`/w/${workspaceId}`}>{"Projects"}</Link> / <span>{project.name}</span>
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

      <form action={addTask} className="card form-row">
        <input name="title" placeholder="Add a task..." required maxLength={200} />
        <input name="description" placeholder="Description (optional)" maxLength={2000} />
        <input name="due_date" type="date" aria-label="Due date" />
        <button type="submit">Add task</button>
      </form>

      {mode === "list" ? (
        <ListView tasks={tasks} workspaceId={workspaceId} projectId={projectId} />
      ) : (
        <BoardView tasks={tasks} workspaceId={workspaceId} projectId={projectId} />
      )}
    </main>
  );
}

function ListView({ tasks, workspaceId, projectId }: { tasks: Task[]; workspaceId: string; projectId: string }) {
  if (tasks.length === 0) return <p className="muted">No tasks yet.</p>;

  return (
    <div className="card table-wrap">
      <table>
        <thead>
          <tr>
            <th>Task</th>
            <th>Due</th>
            <th>Status</th>
            <th aria-label="Actions" />
          </tr>
        </thead>
        <tbody>
          {tasks.map((t) => (
            <tr key={t.id} className={t.status === "done" ? "done" : undefined}>
              <td>
                <strong>{t.title}</strong>
                {t.description && <div className="muted small">{t.description}</div>}
              </td>
              <td className="muted">{t.due_date ?? "—"}</td>
              <td>
                <StatusForm task={t} workspaceId={workspaceId} projectId={projectId} />
              </td>
              <td>
                <DeleteForm task={t} workspaceId={workspaceId} projectId={projectId} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function BoardView({ tasks, workspaceId, projectId }: { tasks: Task[]; workspaceId: string; projectId: string }) {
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
                <strong>{t.title}</strong>
                {t.description && <p className="muted small">{t.description}</p>}
                {t.due_date && <p className="muted small">Due {t.due_date}</p>}
                <div className="task-actions">
                  <StatusForm task={t} workspaceId={workspaceId} projectId={projectId} />
                  <DeleteForm task={t} workspaceId={workspaceId} projectId={projectId} />
                </div>
              </article>
            ))}
          </section>
        );
      })}
    </div>
  );
}

function StatusForm({ task, workspaceId, projectId }: { task: Task; workspaceId: string; projectId: string }) {
  const action = updateTaskStatus.bind(null, workspaceId, projectId);
  return (
    <form action={action} className="inline-form">
      <input type="hidden" name="taskId" value={task.id} />
      <select name="status" defaultValue={task.status} aria-label="Status">
        {STATUSES.map((s) => (
          <option key={s} value={s}>
            {STATUS_LABEL[s]}
          </option>
        ))}
      </select>
      <button type="submit" className="ghost">
        Save
      </button>
    </form>
  );
}

function DeleteForm({ task, workspaceId, projectId }: { task: Task; workspaceId: string; projectId: string }) {
  const action = deleteTask.bind(null, workspaceId, projectId);
  return (
    <form action={action}>
      <input type="hidden" name="taskId" value={task.id} />
      <button type="submit" className="ghost danger">
        Delete
      </button>
    </form>
  );
}
