"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { pool } from "@/lib/db";
import { createSession, destroySession, hashPassword, requireUser, verifyPassword } from "@/lib/auth";
import { canAccessProject, canAccessWorkspace, isUuid } from "@/lib/access";
import { isStatus } from "@/lib/tasks";

// Reads a trimmed, length-limited string from a form field.
function field(formData: FormData, key: string, max: number): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

// Passwords are used as typed, so they are not trimmed.
function rawField(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

// ---------- Auth ----------

export async function signUp(formData: FormData) {
  const name = field(formData, "name", 80);
  const email = field(formData, "email", 200).toLowerCase();
  const password = rawField(formData, "password");

  if (!name || !email.includes("@") || password.length < 8) {
    redirect("/signup?error=invalid");
  }

  const existing = await pool.query("select 1 from users where email = $1", [email]);
  if (existing.rows.length > 0) redirect("/signup?error=exists");

  const { rows } = await pool.query<{ id: string }>(
    "insert into users (email, name, password_hash) values ($1, $2, $3) returning id",
    [email, name, await hashPassword(password)],
  );
  await createSession(rows[0].id);
  redirect("/app");
}

export async function logIn(formData: FormData) {
  const email = field(formData, "email", 200).toLowerCase();
  const password = rawField(formData, "password");

  const { rows } = await pool.query<{ id: string; password_hash: string }>(
    "select id, password_hash from users where email = $1",
    [email],
  );
  const user = rows[0];
  if (!user || !(await verifyPassword(password, user.password_hash))) {
    redirect("/login?error=invalid");
  }
  await createSession(user.id);
  redirect("/app");
}

export async function logOut() {
  await destroySession();
  redirect("/login");
}

// ---------- Workspaces and projects ----------

export async function createWorkspace(formData: FormData) {
  const user = await requireUser();
  const name = field(formData, "name", 80);
  if (!name) return;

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

export async function createProject(workspaceId: string, formData: FormData) {
  const user = await requireUser();
  if (!(await canAccessWorkspace(workspaceId, user.id))) throw new Error("Not allowed");

  const name = field(formData, "name", 100);
  if (!name) return;

  await pool.query("insert into projects (workspace_id, name) values ($1, $2)", [workspaceId, name]);
  revalidatePath(`/w/${workspaceId}`);
}

// ---------- Tasks ----------

export async function createTask(workspaceId: string, projectId: string, formData: FormData) {
  const user = await requireUser();
  if (!(await canAccessProject(projectId, workspaceId, user.id))) throw new Error("Not allowed");

  const title = field(formData, "title", 200);
  if (!title) return;
  const description = field(formData, "description", 2000);
  const dueRaw = field(formData, "due_date", 10);
  const dueDate = /^\d{4}-\d{2}-\d{2}$/.test(dueRaw) ? dueRaw : null;

  await pool.query(
    `insert into tasks (project_id, title, description, due_date, created_by)
     values ($1, $2, $3, $4, $5)`,
    [projectId, title, description, dueDate, user.id],
  );
  revalidatePath(`/w/${workspaceId}/p/${projectId}`);
}

export async function updateTaskStatus(workspaceId: string, projectId: string, formData: FormData) {
  const user = await requireUser();
  if (!(await canAccessProject(projectId, workspaceId, user.id))) throw new Error("Not allowed");

  const taskId = field(formData, "taskId", 64);
  const status = field(formData, "status", 20);
  if (!isUuid(taskId) || !isStatus(status)) return;

  await pool.query(
    "update tasks set status = $1, updated_at = now() where id = $2 and project_id = $3",
    [status, taskId, projectId],
  );
  revalidatePath(`/w/${workspaceId}/p/${projectId}`);
}

export async function deleteTask(workspaceId: string, projectId: string, formData: FormData) {
  const user = await requireUser();
  if (!(await canAccessProject(projectId, workspaceId, user.id))) throw new Error("Not allowed");

  const taskId = field(formData, "taskId", 64);
  if (!isUuid(taskId)) return;

  await pool.query("delete from tasks where id = $1 and project_id = $2", [taskId, projectId]);
  revalidatePath(`/w/${workspaceId}/p/${projectId}`);
}
