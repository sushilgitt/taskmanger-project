import { cache } from "react";
import { pool } from "./db";

export type NavWorkspace = { id: string; name: string; role: string };
export type NavProject = { id: string; name: string; workspace_id: string; workspace_name: string };

// Data for the app sidebar: the user's workspaces and the projects they can open.
// One call per request, shared by the layout through cache().
export const getSidebarData = cache(async (userId: string) => {
  const [workspaces, projects] = await Promise.all([
    pool.query<NavWorkspace>(
      `select w.id, w.name, m.role
         from workspaces w
         join workspace_members m on m.workspace_id = w.id
        where m.user_id = $1
        order by w.created_at`,
      [userId],
    ),
    pool.query<NavProject>(
      `select p.id, p.name, p.workspace_id, w.name as workspace_name
         from projects p
         join workspaces w on w.id = p.workspace_id
        where exists (select 1 from workspace_members m
                       where m.workspace_id = p.workspace_id and m.user_id = $1 and m.role = 'owner')
           or exists (select 1 from project_members pm
                       where pm.project_id = p.id and pm.user_id = $1)
        order by p.created_at`,
      [userId],
    ),
  ]);
  return { workspaces: workspaces.rows, projects: projects.rows };
});
