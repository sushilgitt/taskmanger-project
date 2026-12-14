import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

// Public values from Supabase → Project Settings → API. The anon key is safe in the browser;
// access control comes from Row Level Security and our own checks, not from keeping it secret.
export function supabaseConfig(): { url: string; anonKey: string } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.");
  }
  return { url, anonKey };
}

// For server components, server actions, and route handlers.
export async function createSupabaseServerClient() {
  // Read cookies first: this marks the page as dynamic before the config check runs.
  const jar = await cookies();
  const { url, anonKey } = supabaseConfig();
  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return jar.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) jar.set(name, value, options);
        } catch {
          // Server components can't set cookies. proxy.ts refreshes the session on each request.
        }
      },
    },
  });
}
