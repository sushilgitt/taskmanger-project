import { createHash, randomBytes } from "node:crypto";
import { pool } from "./db";

export const INVITE_DAYS = 7;

export function newInviteToken(): { token: string; hash: string } {
  const token = randomBytes(32).toString("base64url");
  return { token, hash: hashInviteToken(token) };
}

export function hashInviteToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

// Only allow in-app paths after login or sign-up, to prevent open redirects.
export function safeNext(value: unknown): string {
  if (typeof value !== "string") return "/app";
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return "/app";
  return value;
}

export type WorkspaceRole = "owner" | "member";

export async function getWorkspaceRole(workspaceId: string, userId: string): Promise<WorkspaceRole | null> {
  const { rows } = await pool.query<{ role: WorkspaceRole }>(
    "select role from workspace_members where workspace_id = $1 and user_id = $2",
    [workspaceId, userId],
  );
  return rows[0]?.role ?? null;
}
