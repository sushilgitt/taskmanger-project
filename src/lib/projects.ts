import { pool } from "./db";
import { CAN_SEE_PROJECT } from "./myTasks";

export type ProjectRollup = {
  id: string;
  name: string;
  workspace_id: string;
  workspace_name: string;
  total: number;
  done: number;
};

// Every project the user can open, with its task totals. Used by Projects and Portfolios.
export async function getProjectRollup(userId: string): Promise<ProjectRollup[]> {
  const { rows } = await pool.query<ProjectRollup>(
    `select p.id, p.name, p.workspace_id, w.name as workspace_name,
            count(t.id)::int as total,
            count(t.id) filter (where t.status = 'done')::int as done
       from projects p
       join workspaces w on w.id = p.workspace_id
       left join tasks t on t.project_id = p.id
      where ${CAN_SEE_PROJECT}
      group by p.id, w.name, w.created_at
      order by w.created_at, p.created_at`,
    [userId],
  );
  return rows;
}
