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

// One query that does the access check and returns the project name, for page loads.
export async function getAccessibleProject(
  projectId: string,
  workspaceId: string,
  userId: string,
): Promise<{ name: string } | null> {
  if (!isUuid(projectId)) return null;
  const { rows } = await pool.query<{ name: string }>(
    `select p.name
       from projects p
      where p.id = $1 and p.workspace_id = $2
        and (
          exists (select 1 from workspace_members m
                   where m.workspace_id = p.workspace_id and m.user_id = $3 and m.role = 'owner')
          or exists (select 1 from project_members pm
                      where pm.project_id = p.id and pm.user_id = $3)
        )`,
    [projectId, workspaceId, userId],
  );
  return rows[0] ?? null;
}

export async function canAccessProject(
  projectId: string,
  workspaceId: string,
  userId: string,
): Promise<boolean> {
  if (!isUuid(projectId)) return false;
  // Workspace owners see every project. Other members see only projects they were added to.
  const { rows } = await pool.query(
    `select 1
       from projects p
      where p.id = $1 and p.workspace_id = $2
        and (
          exists (select 1 from workspace_members m
                   where m.workspace_id = p.workspace_id and m.user_id = $3 and m.role = 'owner')
          or exists (select 1 from project_members pm
                      where pm.project_id = p.id and pm.user_id = $3)
        )`,
    [projectId, workspaceId, userId],
  );
  return rows.length > 0;
}
