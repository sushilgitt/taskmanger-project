import { pool } from "./db";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID.test(value);
}

// Every data access goes through these checks, so users only see
// workspaces they belong to.

export async function canAccessWorkspace(workspaceId: string, userId: string): Promise<boolean> {
  if (!isUuid(workspaceId)) return false;
  const { rows } = await pool.query(
    "select 1 from workspace_members where workspace_id = $1 and user_id = $2",
    [workspaceId, userId],
  );
  return rows.length > 0;
}

export async function canAccessProject(
  projectId: string,
  workspaceId: string,
  userId: string,
): Promise<boolean> {
  if (!isUuid(projectId)) return false;
  const { rows } = await pool.query(
    `select 1
       from projects p
       join workspace_members m on m.workspace_id = p.workspace_id
      where p.id = $1 and p.workspace_id = $2 and m.user_id = $3`,
    [projectId, workspaceId, userId],
  );
  return rows.length > 0;
}
