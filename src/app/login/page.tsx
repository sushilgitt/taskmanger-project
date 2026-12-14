import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { LoginForm } from "@/components/AuthForms";
import { safeNext } from "@/lib/invites";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; email?: string; error?: string }>;
}) {
  const { next, email, error } = await searchParams;
  const nextPath = safeNext(next);
  const signupHref = nextPath === "/app" ? "/signup" : `/signup?next=${encodeURIComponent(nextPath)}`;

  return (
    <AuthShell title="Log in">
      {error === "link" && (
        <p className="error">That link is invalid or has expired. Log in or request a new one.</p>
      )}
      <LoginForm next={nextPath} prefillEmail={email} />
      <p className="muted">
        <Link href="/forgot-password">Forgot password?</Link>
      </p>
      <p className="muted">
        No account? <Link href={signupHref}>Sign up</Link>
      </p>
    </AuthShell>
  );
}
