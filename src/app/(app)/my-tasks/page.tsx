import Link from "next/link";
import { TaskCheck } from "@/components/TaskCheck";
import { requireUser } from "@/lib/auth";
import { getMyTasks } from "@/lib/myTasks";
import { STATUS_LABEL, timeline } from "@/lib/tasks";

// Every task assigned to the signed-in user, across all workspaces they can still access.
export default async function MyTasksPage() {
  const user = await requireUser();
  const tasks = await getMyTasks(user.id, "all");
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
                    <span className="title-cell">
                      <TaskCheck
                        workspaceId={t.workspace_id}
                        projectId={t.project_id}
                        taskId={t.id}
                        done={t.status === "done"}
                        title={t.title}
                      />
                      <strong>{t.title}</strong>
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
