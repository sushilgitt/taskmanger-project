"use client";

import { useState, useTransition, type FormEvent } from "react";
import { acceptInvite, inviteMember, removeMember, revokeInvite } from "@/app/actions";

export function InviteForm({ workspaceId, projectId }: { workspaceId: string; projectId?: string }) {
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [pending, startTransition] = useTransition();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const email = (form.elements.namedItem("email") as HTMLInputElement).value;
    const role = (form.elements.namedItem("role") as HTMLSelectElement).value;
    setError(null);
    setInfo(null);
    setCopied(false);
    startTransition(async () => {
      const result = await inviteMember(workspaceId, { email, role, projectId });
      if (result && "error" in result && result.error) {
        setError(result.error);
        setLink(null);
      } else if (result && "info" in result && result.info) {
        setInfo(result.info);
        setLink(null);
        form.reset();
      } else if (result && "link" in result) {
        setLink(result.link);
        form.reset();
      }
    });
  }

  async function copyLink() {
    if (!link) return;
    await navigator.clipboard.writeText(link);
    setCopied(true);
  }

  return (
    <div className="card">
      <h2>{projectId ? "Invite to this project" : "Invite a teammate"}</h2>
      {projectId && (
        <p className="small muted">
          New people also join the workspace. They&apos;ll see only the projects they&apos;re added to.
        </p>
      )}
      <form onSubmit={onSubmit} className="form-row">
        {error && <p className="error">{error}</p>}
        <input name="email" type="email" placeholder="teammate@company.com" required />
        <select name="role" defaultValue="member" aria-label="Role">
          <option value="member">Member</option>
          <option value="owner">Owner</option>
        </select>
        <button type="submit" disabled={pending}>
          {pending ? "Creating invite..." : "Create invite link"}
        </button>
      </form>

      {info && <p className="notice">{info}</p>}

      {link && (
        <div className="invite-box">
          <p className="small muted">
            Send this link to the teammate. They must log in with the invited email address. It expires in 7 days.
          </p>
          <div className="copy-row">
            <input value={link} readOnly onFocus={(e) => e.currentTarget.select()} aria-label="Invite link" />
            <button type="button" className="ghost" onClick={copyLink}>
              {copied ? "Copied" : "Copy link"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function RevokeInviteButton({ workspaceId, inviteId }: { workspaceId: string; inviteId: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      className="ghost danger"
      disabled={pending}
      onClick={() => startTransition(() => revokeInvite(workspaceId, { inviteId }).then(() => undefined))}
    >
      Revoke
    </button>
  );
}

export function RemoveMemberButton({ workspaceId, userId }: { workspaceId: string; userId: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <span className="inline-error">
      {error && <span className="small danger-text">{error}</span>}
      <button
        type="button"
        className="ghost danger"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const result = await removeMember(workspaceId, { userId });
            if (result && "error" in result && result.error) setError(result.error);
          })
        }
      >
        Remove
      </button>
    </span>
  );
}

export function AcceptInviteButton({ token }: { token: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <div className="stack">
      {error && <p className="error">{error}</p>}
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const result = await acceptInvite({ token });
            if (result && "error" in result && result.error) setError(result.error);
          })
        }
      >
        {pending ? "Joining..." : "Accept invite"}
      </button>
    </div>
  );
}
