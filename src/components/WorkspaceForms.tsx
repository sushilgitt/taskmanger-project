"use client";

import { useState, useTransition, type FormEvent } from "react";
import { deleteWorkspace, renameWorkspace } from "@/app/actions";

export function RenameWorkspaceForm({ workspaceId, currentName }: { workspaceId: string; currentName: string }) {
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const name = (form.elements.namedItem("name") as HTMLInputElement).value;
    setError(null);
    setSaved(false);
    startTransition(async () => {
      const result = await renameWorkspace(workspaceId, { name });
      if (result && "error" in result && result.error) setError(result.error);
      else setSaved(true);
    });
  }

  return (
    <form onSubmit={onSubmit} className="card">
      <h2>Workspace name</h2>
      {error && <p className="error">{error}</p>}
      <div className="form-row">
        <input name="name" defaultValue={currentName} required maxLength={80} aria-label="Workspace name" />
        <button type="submit" disabled={pending}>
          {pending ? "Saving..." : "Save name"}
        </button>
        {saved && <span className="small muted">Saved</span>}
      </div>
    </form>
  );
}

export function DeleteWorkspaceForm({ workspaceId, workspaceName }: { workspaceId: string; workspaceName: string }) {
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const matches = typed.trim() === workspaceName;

  function onDelete() {
    setError(null);
    startTransition(async () => {
      const result = await deleteWorkspace(workspaceId, { confirmName: typed });
      if (result && "error" in result && result.error) setError(result.error);
    });
  }

  return (
    <div className="card danger-card">
      <h2>Delete workspace</h2>
      <p className="muted small">
        This permanently deletes <strong>{workspaceName}</strong> and all of its projects, tasks, members, and pending
        invites. It can&apos;t be undone.
      </p>
      {error && <p className="error">{error}</p>}
      <label>
        Type <strong>{workspaceName}</strong> to confirm
        <input value={typed} onChange={(e) => setTyped(e.target.value)} aria-label="Confirm workspace name" />
      </label>
      <div style={{ marginTop: "0.9rem" }}>
        <button type="button" className="danger-button" disabled={!matches || pending} onClick={onDelete}>
          {pending ? "Deleting..." : "Delete this workspace"}
        </button>
      </div>
    </div>
  );
}
