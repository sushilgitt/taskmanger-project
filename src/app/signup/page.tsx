import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { SignupForm } from "@/components/AuthForms";

export default function SignupPage() {
  return (
    <AuthShell title="Create your account">
      <SignupForm />
      <p className="muted">
        Already have an account? <Link href="/login">Log in</Link>
      </p>
    </AuthShell>
  );
}
