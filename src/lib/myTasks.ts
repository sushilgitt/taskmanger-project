import { pool } from "./db";
import type { Status } from "./tasks";

export type MyTask = {
  id: string;
  title: string;
  description: string;
  assignee_id: string | null;
  status: Status;
  start_date: string | null;
  due_date: string | null;
  overdue: boolean;
  project_id: string;
  project_name: string;
  workspace_id: string;
  workspace_name: string;
};

export type TaskFilter = "upcoming" | "overdue" | "completed" | "all";

// Only tasks in projects the user can still open (owner of the workspace, or a project member).
export const CAN_SEE_PROJECT = `(
  exists (select 1 from workspace_members m
           where m.workspace_id = p.workspace_id and m.user_id = $1 and m.role = 'owner')
  or exists (select 1 from project_members pm
              where pm.project_id = p.id and pm.user_id = $1)
)`;

const FILTER_SQL: Record<TaskFilter, string> = {
  upcoming: "and t.status <> 'done' and (t.due_date is null or t.due_date >= current_date)",
  overdue: "and t.status <> 'done' and t.due_date < current_date",
  completed: "and t.status = 'done'",
  all: "",
};

// "My week" keeps tasks due within the next 7 days (and tasks with no due date, and overdue ones).
const WEEK_SQL = "and (t.due_date is null or t.due_date <= current_date + 7)";

export async function getMyTasks(
  userId: string,
  filter: TaskFilter,
  limit: number | null = null,
  weekOnly = false,
): Promise<MyTask[]> {
  const { rows } = await pool.query<MyTask>(
    `select t.id, t.title, t.description, t.assignee_id, t.status,
            t.start_date::text as start_date, t.due_date::text as due_date,
            (t.due_date < current_date and t.status <> 'done') as overdue,
            p.id as project_id, p.name as project_name,
            w.id as workspace_id, w.name as workspace_name
       from tasks t
       join projects p on p.id = t.project_id
       join workspaces w on w.id = p.workspace_id
      where t.assignee_id = $1
        and ${CAN_SEE_PROJECT}
        ${FILTER_SQL[filter]}
        ${weekOnly ? WEEK_SQL : ""}
      order by (t.status = 'done'), t.due_date nulls last, t.created_at
      limit $2`,
    [userId, limit],
  );
  return rows;
}

// Project members for a set of projects, keyed by project id. Used for the task dialog's assignee list.
export async function getMembersByProject(projectIds: string[]): Promise<Map<string, { id: string; name: string }[]>> {
  const byProject = new Map<string, { id: string; name: string }[]>();
  if (projectIds.length === 0) return byProject;
  const unique = [...new Set(projectIds)];
  const { rows } = await pool.query<{ project_id: string; id: string; name: string }>(
    `select pm.project_id, u.id, u.name
       from project_members pm join users u on u.id = pm.user_id
      where pm.project_id = any($1::uuid[])
      order by u.name`,
    [unique],
  );
  for (const r of rows) {
    const list = byProject.get(r.project_id) ?? [];
    list.push({ id: r.id, name: r.name });
    byProject.set(r.project_id, list);
  }
  return byProject;
}

// Tab counts for the My tasks card.
export async function getMyTaskCounts(userId: string, weekOnly = false) {
  const { rows } = await pool.query<{ upcoming: number; overdue: number; completed: number }>(
    `select count(*) filter (where t.status <> 'done' and (t.due_date is null or t.due_date >= current_date))::int as upcoming,
            count(*) filter (where t.status <> 'done' and t.due_date < current_date)::int as overdue,
            count(*) filter (where t.status = 'done')::int as completed
       from tasks t
       join projects p on p.id = t.project_id
      where t.assignee_id = $1 and ${CAN_SEE_PROJECT}
        ${weekOnly ? WEEK_SQL : ""}`,
    [userId],
  );
  return rows[0] ?? { upcoming: 0, overdue: 0, completed: 0 };
}

export type HomeProject = {
  id: string;
  name: string;
  workspace_id: string;
  workspace_name: string;
  open_tasks: number;
  due_soon: number;
};

// Projects the user can open, with how many of their tasks are still open.
export async function getHomeProjects(userId: string, limit = 8): Promise<HomeProject[]> {
  const { rows } = await pool.query<HomeProject>(
    `select p.id, p.name, p.workspace_id, w.name as workspace_name,
            count(t.id) filter (where t.status <> 'done')::int as open_tasks,
            count(t.id) filter (where t.status <> 'done' and t.due_date between current_date and current_date + 7)::int as due_soon
       from projects p
       join workspaces w on w.id = p.workspace_id
       left join tasks t on t.project_id = p.id
      where ${CAN_SEE_PROJECT}
      group by p.id, w.name
      order by p.created_at desc
      limit $2`,
    [userId, limit],
  );
  return rows;
}

// Numbers shown in the Home stats row.
export async function getHomeStats(userId: string): Promise<{ collaborators: number }> {
  const { rows } = await pool.query<{ collaborators: number }>(
    `select count(distinct pm.user_id)::int as collaborators
       from project_members pm
       join projects p on p.id = pm.project_id
      where pm.user_id <> $1 and ${CAN_SEE_PROJECT}`,
    [userId],
  );
  return { collaborators: rows[0]?.collaborators ?? 0 };
}
