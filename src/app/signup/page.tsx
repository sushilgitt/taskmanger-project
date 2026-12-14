import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { SignupForm } from "@/components/AuthForms";
import { safeNext } from "@/lib/invites";

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; email?: string }>;
}) {
  const { next, email } = await searchParams;
  const nextPath = safeNext(next);
  const loginHref = nextPath === "/app" ? "/login" : `/login?next=${encodeURIComponent(nextPath)}`;

  return (
    <AuthShell title="Create your account">
      <SignupForm next={nextPath} prefillEmail={email} />
      <p className="muted">
        Already have an account? <Link href={loginHref}>Log in</Link>
      </p>
    </AuthShell>
  );
}
