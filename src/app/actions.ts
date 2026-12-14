"use server";

// Server actions take plain values (not FormData). Client components call them directly.
// Returning { error } lets the form show a message without a redirect.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { pool } from "@/lib/db";
import { createSession, destroySession, hashPassword, requireUser, verifyPassword } from "@/lib/auth";
import { canAccessProject, canAccessWorkspace, isUuid } from "@/lib/access";
import { isStatus } from "@/lib/tasks";

type Result = { error?: string } | void;

function clean(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

// ---------- Auth ----------

export async function signUp(input: { name: string; email: string; password: string }): Promise<Result> {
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
  redirect("/app");
}

export async function logIn(input: { email: string; password: string }): Promise<Result> {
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
  redirect("/app");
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
