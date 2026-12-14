import Link from "next/link";
import { signUp } from "@/app/actions";
import { AuthShell } from "@/components/AuthShell";

const MESSAGES: Record<string, string> = {
  invalid: "Enter your name, a valid email, and a password of at least 8 characters.",
  exists: "An account with this email already exists.",
};

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <AuthShell title="Create your account">
      {error && MESSAGES[error] && <p className="error">{MESSAGES[error]}</p>}
      <form action={signUp} className="stack">
        <label>
          Name
          <input name="name" required maxLength={80} autoComplete="name" />
        </label>
        <label>
          Email
          <input name="email" type="email" required autoComplete="email" />
        </label>
        <label>
          Password (min. 8 characters)
          <input name="password" type="password" required minLength={8} autoComplete="new-password" />
        </label>
        <button type="submit">Create account</button>
      </form>
      <p className="muted">
        Already have an account? <Link href="/login">Log in</Link>
      </p>
    </AuthShell>
  );
}
