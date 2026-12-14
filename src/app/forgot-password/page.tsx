import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { ForgotPasswordForm } from "@/components/AuthForms";

export default function ForgotPasswordPage() {
  return (
    <AuthShell title="Reset password">
      <p className="muted">Enter your account email and we&apos;ll send you a link to choose a new password.</p>
      <ForgotPasswordForm />
      <p className="muted">
        Remembered it? <Link href="/login">Log in</Link>
      </p>
    </AuthShell>
  );
}
