import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { AcceptInviteButton } from "@/components/MemberForms";
import { getCurrentUser } from "@/lib/auth";
import { hashInviteToken } from "@/lib/invites";
import { pool } from "@/lib/db";

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;

  const { rows } = await pool.query<{ workspace_name: string; email: string; role: string }>(
    `select w.name as workspace_name, i.email, i.role
       from workspace_invites i
       join workspaces w on w.id = i.workspace_id
      where i.token_hash = $1 and i.accepted_at is null and i.expires_at > now()`,
    [hashInviteToken(token)],
  );
  const invite = rows[0];

  if (!invite) {
    return (
      <AuthShell title="Invite not valid">
        <p className="muted">This invite link is invalid, has been revoked, or has expired.</p>
        <p>
          <Link href="/login">Go to log in</Link>
        </p>
      </AuthShell>
    );
  }

  const user = await getCurrentUser();
  const joinPath = `/invite/${token}`;
  const emailParam = encodeURIComponent(invite.email);
  const nextParam = encodeURIComponent(joinPath);

  if (!user) {
    return (
      <AuthShell title={`Join ${invite.workspace_name}`}>
        <p className="muted">
          You were invited to <strong>{invite.workspace_name}</strong> as a {invite.role}. Log in or create an account
          with <strong>{invite.email}</strong> to join.
        </p>
        <div className="stack">
          <Link href={`/login?next=${nextParam}&email=${emailParam}`} className="btn btn-lg">
            Log in
          </Link>
          <Link href={`/signup?next=${nextParam}&email=${emailParam}`} className="btn btn-lg ghost">
            Create account
          </Link>
        </div>
      </AuthShell>
    );
  }

  if (user.email.toLowerCase() !== invite.email.toLowerCase()) {
    return (
      <AuthShell title="Wrong account">
        <p className="muted">
          You&apos;re logged in as <strong>{user.email}</strong>, but this invite is for a different email address.
          Log out and sign in with the invited account to join.
        </p>
        <p>
          <Link href="/app">Back to your workspaces</Link>
        </p>
      </AuthShell>
    );
  }

  return (
    <AuthShell title={`Join ${invite.workspace_name}`}>
      <p className="muted">
        You&apos;ve been invited to <strong>{invite.workspace_name}</strong> as a {invite.role}.
      </p>
      <AcceptInviteButton token={token} />
    </AuthShell>
  );
}
