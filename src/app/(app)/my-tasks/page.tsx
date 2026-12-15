import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { pool } from "@/lib/db";
import { STATUS_LABEL, type Status } from "@/lib/tasks";

type MyTask = {
  id: string;
  title: string;
  status: Status;
  start_date: string | null;
  due_date: string | null;
  overdue: boolean;
  project_id: string;
  project_name: string;
  workspace_id: string;
  workspace_name: string;
};

// Every task assigned to the signed-in user, across all workspaces they can still access.
export default async function MyTasksPage() {
  const user = await requireUser();

  const { rows: tasks } = await pool.query<MyTask>(
    `select t.id, t.title, t.status,
            t.start_date::text as start_date, t.due_date::text as due_date,
            (t.due_date < current_date and t.status <> 'done') as overdue,
            p.id as project_id, p.name as project_name,
            w.id as workspace_id, w.name as workspace_name
       from tasks t
       join projects p on p.id = t.project_id
       join workspaces w on w.id = p.workspace_id
      where t.assignee_id = $1
        and (
          exists (select 1 from workspace_members m
                   where m.workspace_id = p.workspace_id and m.user_id = $1 and m.role = 'owner')
          or exists (select 1 from project_members pm
                      where pm.project_id = p.id and pm.user_id = $1)
        )
      order by (t.status = 'done'), t.due_date nulls last, t.created_at`,
    [user.id],
  );

  const open = tasks.filter((t) => t.status !== "done").length;

  return (
    <main className="container">
      <h1>My tasks</h1>
      <p className="muted">
        {tasks.length === 0
          ? "Nothing is assigned to you yet."
          : `${open} open ${open === 1 ? "task" : "tasks"} assigned to you`}
      </p>

      {tasks.length > 0 && (
        <div className="card table-wrap">
          <table>
            <thead>
              <tr>
                <th>Task</th>
                <th>Project</th>
                <th>Timeline</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {tasks.map((t) => (
                <tr key={t.id} className={t.status === "done" ? "done" : undefined}>
                  <td>
                    <strong>{t.title}</strong>
                    {t.overdue && <span className="overdue-tag">Overdue</span>}
                  </td>
                  <td>
                    <Link href={`/w/${t.workspace_id}/p/${t.project_id}`}>{t.project_name}</Link>
                    <div className="muted small">{t.workspace_name}</div>
                  </td>
                  <td className="muted">{timeline(t)}</td>
                  <td>{STATUS_LABEL[t.status]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}

function timeline(t: MyTask): string {
  if (t.start_date && t.due_date) return `${t.start_date} → ${t.due_date}`;
  if (t.due_date) return `Due ${t.due_date}`;
  if (t.start_date) return `Starts ${t.start_date}`;
  return "—";
}
