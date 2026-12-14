import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { LoginForm } from "@/components/AuthForms";
import { safeNext } from "@/lib/invites";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; email?: string }>;
}) {
  const { next, email } = await searchParams;
  const nextPath = safeNext(next);
  const signupHref = nextPath === "/app" ? "/signup" : `/signup?next=${encodeURIComponent(nextPath)}`;

  return (
    <AuthShell title="Log in">
      <LoginForm next={nextPath} prefillEmail={email} />
      <p className="muted">
        No account? <Link href={signupHref}>Sign up</Link>
      </p>
    </AuthShell>
  );
}
