"use server";

// Server actions take plain values (not FormData). Client components call them directly.
// Returning { error } lets the form show a message without a redirect.

import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { pool } from "@/lib/db";
import { INVITE_DAYS, getWorkspaceRole, hashInviteToken, newInviteToken, safeNext } from "@/lib/invites";
import { requireUser, syncProfile } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase";
import { canAccessProject, canAccessWorkspace, isUuid } from "@/lib/access";
import { isStatus } from "@/lib/tasks";
import { HOME_WIDGET_COOKIE, isHomeWidget, readHomeWidgets } from "@/lib/widgets";

type Result = { error?: string; info?: string } | void;

function clean(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

// ---------- Auth (Supabase Auth) ----------

function authMessage(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("already registered") || m.includes("already exists")) return "An account with this email already exists.";
  if (m.includes("rate limit") || m.includes("too many")) return "Too many attempts. Wait a minute and try again.";
  return "Something went wrong. Please try again.";
}

export async function signUp(input: { name: string; email: string; password: string; next?: string }): Promise<Result> {
  const name = clean(input.name, 80);
  const email = clean(input.email, 200).toLowerCase();
  const password = typeof input.password === "string" ? input.password : "";

  if (!name || !email.includes("@") || password.length < 8) {
    return { error: "Enter your name, a valid email, and a password of at least 8 characters." };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { name } } });
  if (error) return { error: authMessage(error.message) };

  // With email confirmation on, Supabase returns no session until the link is clicked.
  if (!data.session) {
    return { info: `We sent a confirmation link to ${email}. Open it to activate your account, then log in.` };
  }
  if (data.user) await syncProfile(data.user);
  redirect(safeNext(input.next));
}

export async function logIn(input: { email: string; password: string; next?: string }): Promise<Result> {
  const email = clean(input.email, 200).toLowerCase();
  const password = typeof input.password === "string" ? input.password : "";

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) {
    if (error?.message.toLowerCase().includes("not confirmed")) {
      return { error: "Confirm your email first. Open the link we sent you, then log in." };
    }
    return { error: "Email or password is incorrect." };
  }
  await syncProfile(data.user);
  redirect(safeNext(input.next));
}

export async function logOut(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect("/login");
}

// Always answers the same way, so the form can't be used to find which emails have accounts.
export async function requestPasswordReset(input: { email: string }): Promise<Result> {
  const email = clean(input.email, 200).toLowerCase();
  if (email.includes("@")) {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.resetPasswordForEmail(email);
  }
  return { info: "If an account exists for that email, we've sent a link to reset the password." };
}

export async function updatePassword(input: { password: string }): Promise<Result> {
  await requireUser();
  const password = typeof input.password === "string" ? input.password : "";
  if (password.length < 8) return { error: "Use a password of at least 8 characters." };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: "Couldn't update your password. Request a new reset link and try again." };
  redirect("/app");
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

  const { rows } = await pool.query<{ id: string }>(
    "insert into projects (workspace_id, name) values ($1, $2) returning id",
    [workspaceId, name],
  );
  // The creator joins the project so they can see it right away.
  await pool.query("insert into project_members (project_id, user_id) values ($1, $2)", [rows[0].id, user.id]);
  revalidatePath(`/w/${workspaceId}`);
}

// ---------- Tasks ----------

// Accepts only real calendar dates in YYYY-MM-DD form.
function dateOrNull(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const parsed = new Date(value + "T00:00:00Z");
  return Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value ? null : value;
}

// Returns the user id if they are on the project, null for unassigned, or false if not allowed.
async function validAssignee(projectId: string, raw: unknown): Promise<string | null | false> {
  if (typeof raw !== "string" || raw === "") return null;
  if (!isUuid(raw)) return false;
  const { rows } = await pool.query("select 1 from project_members where project_id = $1 and user_id = $2", [projectId, raw]);
  return rows.length > 0 ? raw : false;
}

export async function createTask(
  workspaceId: string,
  projectId: string,
  input: { title: string; description?: string; assigneeId?: string; startDate?: string; dueDate?: string },
): Promise<Result> {
  const user = await requireUser();
  if (!(await canAccessProject(projectId, workspaceId, user.id))) return { error: "Not allowed." };

  const title = clean(input.title, 200);
  if (!title) return { error: "Enter a task title." };
  const description = clean(input.description, 2000);
  const startDate = dateOrNull(clean(input.startDate, 10));
  const dueDate = dateOrNull(clean(input.dueDate, 10));
  if (startDate && dueDate && startDate > dueDate) return { error: "The start date must be on or before the due date." };

  const assigneeId = await validAssignee(projectId, input.assigneeId);
  if (assigneeId === false) return { error: "Assign someone who is on this project." };

  await pool.query(
    `insert into tasks (project_id, title, description, start_date, due_date, assignee_id, created_by)
     values ($1, $2, $3, $4, $5, $6, $7)`,
    [projectId, title, description, startDate, dueDate, assigneeId, user.id],
  );
  revalidatePath(`/w/${workspaceId}/p/${projectId}`);
}

export async function updateTaskAssignee(
  workspaceId: string,
  projectId: string,
  input: { taskId: string; assigneeId: string },
): Promise<Result> {
  const user = await requireUser();
  if (!(await canAccessProject(projectId, workspaceId, user.id))) return { error: "Not allowed." };
  if (!isUuid(input.taskId)) return { error: "Task not found." };

  const assigneeId = await validAssignee(projectId, input.assigneeId);
  if (assigneeId === false) return { error: "Assign someone who is on this project." };

  await pool.query(
    "update tasks set assignee_id = $1, updated_at = now() where id = $2 and project_id = $3",
    [assigneeId, input.taskId, projectId],
  );
  revalidatePath(`/w/${workspaceId}/p/${projectId}`);
}

// Adds someone who is already in the workspace to this project.
export async function addProjectMember(workspaceId: string, projectId: string, input: { userId: string }): Promise<Result> {
  const user = await requireUser();
  if (!(await canAccessProject(projectId, workspaceId, user.id))) return { error: "Not allowed." };
  if (!isUuid(input.userId)) return { error: "Pick a teammate." };

  const { rows } = await pool.query(
    "select 1 from workspace_members where workspace_id = $1 and user_id = $2",
    [workspaceId, input.userId],
  );
  if (rows.length === 0) return { error: "That person isn't in this workspace. Invite them to the workspace first." };

  await pool.query(
    "insert into project_members (project_id, user_id) values ($1, $2) on conflict do nothing",
    [projectId, input.userId],
  );
  revalidatePath(`/w/${workspaceId}/p/${projectId}`);
}

// Removes someone from this project and unassigns their tasks here.
export async function removeProjectMember(workspaceId: string, projectId: string, input: { userId: string }): Promise<Result> {
  const user = await requireUser();
  if (!(await canAccessProject(projectId, workspaceId, user.id))) return { error: "Not allowed." };
  if (!isUuid(input.userId)) return { error: "Person not found." };

  await pool.query("delete from project_members where project_id = $1 and user_id = $2", [projectId, input.userId]);
  await pool.query("update tasks set assignee_id = null where project_id = $1 and assignee_id = $2", [projectId, input.userId]);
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
  revalidatePath("/app");
  revalidatePath("/my-tasks");
}

// Saves every editable field of a task from the task dialog.
export async function updateTask(
  workspaceId: string,
  projectId: string,
  input: {
    taskId: string;
    title: string;
    description?: string;
    status: string;
    assigneeId?: string;
    startDate?: string;
    dueDate?: string;
  },
): Promise<Result> {
  const user = await requireUser();
  if (!(await canAccessProject(projectId, workspaceId, user.id))) return { error: "Not allowed." };

  const taskId = clean(input.taskId, 64);
  if (!isUuid(taskId)) return { error: "Task not found." };

  const title = clean(input.title, 200);
  if (!title) return { error: "Enter a task title." };
  const status = clean(input.status, 20);
  if (!isStatus(status)) return { error: "Invalid status." };
  const description = clean(input.description, 2000);
  const startDate = dateOrNull(clean(input.startDate, 10));
  const dueDate = dateOrNull(clean(input.dueDate, 10));
  if (startDate && dueDate && startDate > dueDate) return { error: "The start date must be on or before the due date." };

  const assigneeId = await validAssignee(projectId, input.assigneeId);
  if (assigneeId === false) return { error: "Assign someone who is on this project." };

  const { rowCount } = await pool.query(
    `update tasks
        set title = $1, description = $2, status = $3, start_date = $4, due_date = $5,
            assignee_id = $6, updated_at = now()
      where id = $7 and project_id = $8`,
    [title, description, status, startDate, dueDate, assigneeId, taskId, projectId],
  );
  if (!rowCount) return { error: "Task not found." };

  revalidatePath(`/w/${workspaceId}/p/${projectId}`);
  revalidatePath("/app");
  revalidatePath("/my-tasks");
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
  revalidatePath("/app");
  revalidatePath("/my-tasks");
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
  input: { email: string; role: string; projectId?: string },
): Promise<Result | { link: string }> {
  const user = await requireOwner(workspaceId);

  const email = clean(input.email, 200).toLowerCase();
  if (!email.includes("@")) return { error: "Enter a valid email address." };
  const role = input.role === "owner" ? "owner" : "member";

  // Optional: invite straight into a project. The person also joins the workspace.
  const projectId = typeof input.projectId === "string" && isUuid(input.projectId) ? input.projectId : null;
  if (projectId) {
    const { rows } = await pool.query("select 1 from projects where id = $1 and workspace_id = $2", [projectId, workspaceId]);
    if (rows.length === 0) return { error: "That project isn't in this workspace." };
  }

  const existing = await pool.query<{ id: string }>(
    `select u.id from workspace_members m join users u on u.id = m.user_id
      where m.workspace_id = $1 and lower(u.email) = $2`,
    [workspaceId, email],
  );
  if (existing.rows.length > 0) {
    if (!projectId) return { error: "That person is already a member." };
    await pool.query(
      "insert into project_members (project_id, user_id) values ($1, $2) on conflict do nothing",
      [projectId, existing.rows[0].id],
    );
    revalidatePath(`/w/${workspaceId}/p/${projectId}`);
    return { info: "They're already in the workspace, so they've been added to the project." };
  }

  const { token, hash } = newInviteToken();
  await pool.query(
    "delete from workspace_invites where workspace_id = $1 and lower(email) = $2 and accepted_at is null",
    [workspaceId, email],
  );
  await pool.query(
    `insert into workspace_invites (workspace_id, email, role, token_hash, invited_by, expires_at, project_id)
     values ($1, $2, $3, $4, $5, now() + ($6 || ' days')::interval, $7)`,
    [workspaceId, email, role, hash, user.id, String(INVITE_DAYS), projectId],
  );
  revalidatePath(`/w/${workspaceId}/members`);
  if (projectId) revalidatePath(`/w/${workspaceId}/p/${projectId}`);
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

  const { rows } = await pool.query<{ id: string; workspace_id: string; email: string; role: string; project_id: string | null }>(
    `select id, workspace_id, email, role, project_id from workspace_invites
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
  if (invite.project_id) {
    await pool.query(
      "insert into project_members (project_id, user_id) values ($1, $2) on conflict do nothing",
      [invite.project_id, user.id],
    );
  }
  await pool.query("update workspace_invites set accepted_at = now() where id = $1", [invite.id]);
  redirect(invite.project_id ? `/w/${invite.workspace_id}/p/${invite.project_id}` : `/w/${invite.workspace_id}`);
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

// Shows or hides one of the extra Home cards for the signed-in user.
export async function setHomeWidget(widgetId: string, enabled: boolean): Promise<void> {
  await requireUser();
  if (!isHomeWidget(widgetId)) return;
  const current = await readHomeWidgets();
  const next = enabled ? [...new Set([...current, widgetId])] : current.filter((id) => id !== widgetId);
  (await cookies()).set(HOME_WIDGET_COOKIE, next.join(","), {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
    httpOnly: true,
  });
  revalidatePath("/app");
}

// Project-level management. Only the workspace owner can rename or delete a project.
async function ownerOfWorkspace(workspaceId: string): Promise<boolean> {
  const user = await requireUser();
  return isUuid(workspaceId) && (await getWorkspaceRole(workspaceId, user.id)) === "owner";
}

export async function renameProject(
  workspaceId: string,
  projectId: string,
  input: { name: string },
): Promise<Result> {
  if (!isUuid(projectId) || !(await ownerOfWorkspace(workspaceId))) {
    return { error: "Only workspace owners can change projects." };
  }
  const name = clean(input.name, 80);
  if (!name) return { error: "Enter a project name." };

  await pool.query("update projects set name = $1 where id = $2 and workspace_id = $3", [name, projectId, workspaceId]);
  revalidatePath(`/w/${workspaceId}`);
  revalidatePath(`/w/${workspaceId}/p/${projectId}`);
  revalidatePath("/app");
  revalidatePath("/projects");
  revalidatePath("/portfolios");
  revalidatePath("/my-tasks");
}

// Deletes the project with its tasks and team links. The caller must type the exact project name.
export async function deleteProject(
  workspaceId: string,
  projectId: string,
  input: { confirmName: string },
): Promise<Result> {
  if (!isUuid(projectId) || !(await ownerOfWorkspace(workspaceId))) {
    return { error: "Only workspace owners can delete projects." };
  }

  const { rows } = await pool.query<{ name: string }>(
    "select name from projects where id = $1 and workspace_id = $2",
    [projectId, workspaceId],
  );
  const current = rows[0];
  if (!current) return { error: "Project not found." };
  if (clean(input.confirmName, 80) !== current.name) {
    return { error: "The name doesn't match. Type the project name exactly to delete it." };
  }

  await pool.query("delete from projects where id = $1 and workspace_id = $2", [projectId, workspaceId]);
  revalidatePath("/app");
  revalidatePath("/projects");
  revalidatePath("/portfolios");
  revalidatePath("/my-tasks");
  revalidatePath(`/w/${workspaceId}`);
  redirect(`/w/${workspaceId}`);
}
