import Link from "next/link";
import { TaskCheck } from "@/components/TaskCheck";
import { TaskDialog } from "@/components/TaskDialog";
import type { Member } from "@/components/TaskForms";
import { requireUser } from "@/lib/auth";
import { pool } from "@/lib/db";
import { getMyTasks } from "@/lib/myTasks";
import { STATUS_LABEL, timeline } from "@/lib/tasks";

// Every task assigned to the signed-in user, across all workspaces they can still access.
export default async function MyTasksPage() {
  const user = await requireUser();
  const tasks = await getMyTasks(user.id, "all");
  const open = tasks.filter((t) => t.status !== "done").length;

  // Project members, so the task dialog can offer the same assignee choices as the project page.
  const projectIds = [...new Set(tasks.map((t) => t.project_id))];
  const { rows: people } =
    projectIds.length > 0
      ? await pool.query<{ project_id: string; id: string; name: string }>(
          `select pm.project_id, u.id, u.name
             from project_members pm join users u on u.id = pm.user_id
            where pm.project_id = any($1::uuid[])
            order by u.name`,
          [projectIds],
        )
      : { rows: [] };
  const membersByProject = new Map<string, Member[]>();
  for (const p of people) {
    const list = membersByProject.get(p.project_id) ?? [];
    list.push({ id: p.id, name: p.name });
    membersByProject.set(p.project_id, list);
  }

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
                    <span className="title-cell">
                      <TaskCheck
                        workspaceId={t.workspace_id}
                        projectId={t.project_id}
                        taskId={t.id}
                        done={t.status === "done"}
                        title={t.title}
                      />
                      <TaskDialog
                        workspaceId={t.workspace_id}
                        projectId={t.project_id}
                        task={t}
                        members={membersByProject.get(t.project_id) ?? []}
                        context={`${t.project_name} · ${t.workspace_name}`}
                      />
                    </span>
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
