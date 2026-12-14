"use server";

// Server actions take plain values (not FormData). Client components call them directly.
// Returning { error } lets the form show a message without a redirect.

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { pool } from "@/lib/db";
import { INVITE_DAYS, getWorkspaceRole, hashInviteToken, newInviteToken, safeNext } from "@/lib/invites";
import { createSession, destroySession, hashPassword, requireUser, verifyPassword } from "@/lib/auth";
import { canAccessProject, canAccessWorkspace, isUuid } from "@/lib/access";
import { isStatus } from "@/lib/tasks";

type Result = { error?: string } | void;

function clean(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

// ---------- Auth ----------

export async function signUp(input: { name: string; email: string; password: string; next?: string }): Promise<Result> {
  const name = clean(input.name, 80);
  const email = clean(input.email, 200).toLowerCase();
  const password = typeof input.password === "string" ? input.password : "";

  if (!name || !email.includes("@") || password.length < 8) {
    return { error: "Enter your name, a valid email, and a password of at least 8 characters." };
  }

  const existing = await pool.query("select 1 from users where email = $1", [email]);
  if (existing.rows.length > 0) return { error: "An account with this email already exists." };

  const { rows } = await pool.query<{ id: string }>(
    "insert into users (email, name, password_hash) values ($1, $2, $3) returning id",
    [email, name, await hashPassword(password)],
  );
  await createSession(rows[0].id);
  redirect(safeNext(input.next));
}

export async function logIn(input: { email: string; password: string; next?: string }): Promise<Result> {
  const email = clean(input.email, 200).toLowerCase();
  const password = typeof input.password === "string" ? input.password : "";

  const { rows } = await pool.query<{ id: string; password_hash: string }>(
    "select id, password_hash from users where email = $1",
    [email],
  );
  const user = rows[0];
  if (!user || !(await verifyPassword(password, user.password_hash))) {
    return { error: "Email or password is incorrect." };
  }
  await createSession(user.id);
  redirect(safeNext(input.next));
}

export async function logOut(): Promise<void> {
  await destroySession();
  redirect("/login");
}

// ---------- Workspaces and projects ----------

export async function createWorkspace(input: { name: string }): Promise<Result> {
  const user = await requireUser();
  const name = clean(input.name, 80);
  if (!name) return { error: "Enter a workspace name." };

  const { rows } = await pool.query<{ workspace_id: string }>(
    `with w as (
       insert into workspaces (name, created_by) values ($1, $2::uuid) returning id
     )
     insert into workspace_members (workspace_id, user_id, role)
     select id, $2::uuid, 'owner' from w
     returning workspace_id`,
    [name, user.id],
  );
  redirect(`/w/${rows[0].workspace_id}`);
}

export async function createProject(workspaceId: string, input: { name: string }): Promise<Result> {
  const user = await requireUser();
  if (!(await canAccessWorkspace(workspaceId, user.id))) return { error: "Not allowed." };

  const name = clean(input.name, 100);
  if (!name) return { error: "Enter a project name." };

  await pool.query("insert into projects (workspace_id, name) values ($1, $2)", [workspaceId, name]);
  revalidatePath(`/w/${workspaceId}`);
}

// ---------- Tasks ----------

export async function createTask(
  workspaceId: string,
  projectId: string,
  input: { title: string; description?: string; dueDate?: string },
): Promise<Result> {
  const user = await requireUser();
  if (!(await canAccessProject(projectId, workspaceId, user.id))) return { error: "Not allowed." };

  const title = clean(input.title, 200);
  if (!title) return { error: "Enter a task title." };
  const description = clean(input.description, 2000);
  const dueRaw = clean(input.dueDate, 10);
  const dueDate = /^\d{4}-\d{2}-\d{2}$/.test(dueRaw) ? dueRaw : null;

  await pool.query(
    `insert into tasks (project_id, title, description, due_date, created_by)
     values ($1, $2, $3, $4, $5)`,
    [projectId, title, description, dueDate, user.id],
  );
  revalidatePath(`/w/${workspaceId}/p/${projectId}`);
}

export async function updateTaskStatus(
  workspaceId: string,
  projectId: string,
  input: { taskId: string; status: string },
): Promise<Result> {
  const user = await requireUser();
  if (!(await canAccessProject(projectId, workspaceId, user.id))) return { error: "Not allowed." };

  const taskId = clean(input.taskId, 64);
  const status = clean(input.status, 20);
  if (!isUuid(taskId) || !isStatus(status)) return { error: "Invalid task or status." };

  await pool.query(
    "update tasks set status = $1, updated_at = now() where id = $2 and project_id = $3",
    [status, taskId, projectId],
  );
  revalidatePath(`/w/${workspaceId}/p/${projectId}`);
}

export async function deleteTask(
  workspaceId: string,
  projectId: string,
  input: { taskId: string },
): Promise<Result> {
  const user = await requireUser();
  if (!(await canAccessProject(projectId, workspaceId, user.id))) return { error: "Not allowed." };

  const taskId = clean(input.taskId, 64);
  if (!isUuid(taskId)) return { error: "Invalid task." };

  await pool.query("delete from tasks where id = $1 and project_id = $2", [taskId, projectId]);
  revalidatePath(`/w/${workspaceId}/p/${projectId}`);
}

// ---------- Members and invites ----------

async function appBaseUrl(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

// Only workspace owners can manage members.
async function requireOwner(workspaceId: string) {
  const user = await requireUser();
  const role = isUuid(workspaceId) ? await getWorkspaceRole(workspaceId, user.id) : null;
  if (role !== "owner") throw new Error("Only owners can manage members.");
  return user;
}

export async function inviteMember(
  workspaceId: string,
  input: { email: string; role: string },
): Promise<Result | { link: string }> {
  const user = await requireOwner(workspaceId);

  const email = clean(input.email, 200).toLowerCase();
  if (!email.includes("@")) return { error: "Enter a valid email address." };
  const role = input.role === "owner" ? "owner" : "member";

  const existing = await pool.query(
    `select 1 from workspace_members m join users u on u.id = m.user_id
      where m.workspace_id = $1 and lower(u.email) = $2`,
    [workspaceId, email],
  );
  if (existing.rows.length > 0) return { error: "That person is already a member." };

  const { token, hash } = newInviteToken();
  await pool.query(
    "delete from workspace_invites where workspace_id = $1 and lower(email) = $2 and accepted_at is null",
    [workspaceId, email],
  );
  await pool.query(
    `insert into workspace_invites (workspace_id, email, role, token_hash, invited_by, expires_at)
     values ($1, $2, $3, $4, $5, now() + ($6 || ' days')::interval)`,
    [workspaceId, email, role, hash, user.id, String(INVITE_DAYS)],
  );
  revalidatePath(`/w/${workspaceId}/members`);
  return { link: `${await appBaseUrl()}/invite/${token}` };
}

export async function revokeInvite(workspaceId: string, input: { inviteId: string }): Promise<Result> {
  await requireOwner(workspaceId);
  const inviteId = clean(input.inviteId, 64);
  if (!isUuid(inviteId)) return { error: "Invalid invite." };
  await pool.query(
    "delete from workspace_invites where id = $1 and workspace_id = $2 and accepted_at is null",
    [inviteId, workspaceId],
  );
  revalidatePath(`/w/${workspaceId}/members`);
}

export async function removeMember(workspaceId: string, input: { userId: string }): Promise<Result> {
  const user = await requireOwner(workspaceId);
  const targetId = clean(input.userId, 64);
  if (!isUuid(targetId)) return { error: "Invalid member." };
  if (targetId === user.id) return { error: "You can't remove yourself." };

  const { rows } = await pool.query<{ role: string }>(
    "select role from workspace_members where workspace_id = $1 and user_id = $2",
    [workspaceId, targetId],
  );
  if (rows[0]?.role === "owner") {
    const owners = await pool.query<{ n: number }>(
      "select count(*)::int as n from workspace_members where workspace_id = $1 and role = 'owner'",
      [workspaceId],
    );
    if (owners.rows[0].n <= 1) return { error: "A workspace needs at least one owner." };
  }

  await pool.query("delete from workspace_members where workspace_id = $1 and user_id = $2", [workspaceId, targetId]);
  revalidatePath(`/w/${workspaceId}/members`);
}

export async function acceptInvite(input: { token: string }): Promise<Result> {
  const user = await requireUser();
  const token = clean(input.token, 200);
  if (!token) return { error: "This invite link is invalid." };

  const { rows } = await pool.query<{ id: string; workspace_id: string; email: string; role: string }>(
    `select id, workspace_id, email, role from workspace_invites
      where token_hash = $1 and accepted_at is null and expires_at > now()`,
    [hashInviteToken(token)],
  );
  const invite = rows[0];
  if (!invite) return { error: "This invite is invalid or has expired." };
  if (invite.email.toLowerCase() !== user.email.toLowerCase()) {
    return { error: "This invite was sent to a different email address. Log in with that account to join." };
  }

  await pool.query(
    `insert into workspace_members (workspace_id, user_id, role) values ($1, $2, $3)
     on conflict (workspace_id, user_id) do nothing`,
    [invite.workspace_id, user.id, invite.role],
  );
  await pool.query("update workspace_invites set accepted_at = now() where id = $1", [invite.id]);
  redirect(`/w/${invite.workspace_id}`);
}

// ---------- Workspace settings ----------

export async function renameWorkspace(workspaceId: string, input: { name: string }): Promise<Result> {
  await requireOwner(workspaceId);
  const name = clean(input.name, 80);
  if (!name) return { error: "Enter a workspace name." };

  await pool.query("update workspaces set name = $1 where id = $2", [name, workspaceId]);
  revalidatePath(`/w/${workspaceId}`);
  revalidatePath(`/w/${workspaceId}/settings`);
  revalidatePath("/app");
}

// Deletes the workspace and, through foreign-key cascades, its projects, tasks,
// members, and invites. The caller must type the exact workspace name to confirm.
export async function deleteWorkspace(workspaceId: string, input: { confirmName: string }): Promise<Result> {
  await requireOwner(workspaceId);

  const { rows } = await pool.query<{ name: string }>("select name from workspaces where id = $1", [workspaceId]);
  const current = rows[0];
  if (!current) return { error: "Workspace not found." };
  if (clean(input.confirmName, 80) !== current.name) {
    return { error: "The name doesn't match. Type the workspace name exactly to delete it." };
  }

  await pool.query("delete from workspaces where id = $1", [workspaceId]);
  redirect("/app");
}
