import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { LoginForm } from "@/components/AuthForms";

export default function LoginPage() {
  return (
    <AuthShell title="Log in">
      <LoginForm />
      <p className="muted">
        No account? <Link href="/signup">Sign up</Link>
      </p>
    </AuthShell>
  );
}
