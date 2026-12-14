import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { syncProfile } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase";
import { safeNext } from "@/lib/invites";

// Handles links from Supabase emails: sign-up confirmation and password reset.
// The email templates point here with ?token_hash=...&type=signup or type=recovery.
const TYPES: EmailOtpType[] = ["signup", "recovery", "email_change", "invite", "magiclink"];

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;

  if (!tokenHash || !type || !TYPES.includes(type)) {
    return NextResponse.redirect(new URL("/login?error=link", url.origin));
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
  if (error || !data.user) {
    return NextResponse.redirect(new URL("/login?error=link", url.origin));
  }

  await syncProfile(data.user);

  const fallback = type === "recovery" ? "/reset-password" : "/app";
  const next = safeNext(url.searchParams.get("next") ?? fallback);
  return NextResponse.redirect(new URL(next, url.origin));
}
