import { cache } from "react";
import { redirect } from "next/navigation";
import { pool } from "./db";
import { createSupabaseServerClient } from "./supabase";

export type SessionUser = { id: string; name: string; email: string };

type ProfileSource = { id: string; email?: string | null; user_metadata?: Record<string, unknown> | null };

// Supabase Auth owns login, passwords, and sessions. Our `users` table keeps the app's
// profile (name and email), keyed by the same id as the Supabase user.
export async function syncProfile(user: ProfileSource): Promise<SessionUser | null> {
  const email = (user.email ?? "").toLowerCase();
  const name = (typeof user.user_metadata?.name === "string" && user.user_metadata.name) || email;

  const { rows } = await pool.query<SessionUser>("select id, name, email from users where id = $1", [user.id]);
  if (rows[0]) return rows[0];

  await pool.query(
    "insert into users (id, email, name) values ($1, $2, $3) on conflict (id) do nothing",
    [user.id, email, name],
  );
  const created = await pool.query<SessionUser>("select id, name, email from users where id = $1", [user.id]);
  return created.rows[0] ?? null;
}

// cache() makes this run once per request even if several components call it.
// getClaims() verifies the session JWT locally (keys are cached), so a page load does not
// make a network call to Supabase Auth. proxy.ts keeps the session cookies fresh.
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (error || !claims?.sub) return null;
  return syncProfile({
    id: claims.sub,
    email: typeof claims.email === "string" ? claims.email : null,
    user_metadata: (claims.user_metadata as Record<string, unknown> | undefined) ?? null,
  });
});

export async function requireUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}
