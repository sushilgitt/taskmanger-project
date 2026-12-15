"use client";

import { useState, useTransition, type FormEvent } from "react";
import { deleteProject, renameProject } from "@/app/actions";

export function RenameProjectForm({
  workspaceId,
  projectId,
  currentName,
}: {
  workspaceId: string;
  projectId: string;
  currentName: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = (event.currentTarget.elements.namedItem("name") as HTMLInputElement).value;
    setError(null);
    setSaved(false);
    startTransition(async () => {
      const result = await renameProject(workspaceId, projectId, { name });
      if (result && "error" in result && result.error) setError(result.error);
      else setSaved(true);
    });
  }

  return (
    <form onSubmit={onSubmit} className="card">
      <h2>Project name</h2>
      {error && <p className="error">{error}</p>}
      <div className="form-row">
        <input name="name" defaultValue={currentName} required maxLength={80} aria-label="Project name" />
        <button type="submit" disabled={pending}>
          {pending ? "Saving..." : "Save name"}
        </button>
        {saved && <span className="small muted">Saved</span>}
      </div>
    </form>
  );
}

export function DeleteProjectForm({
  workspaceId,
  projectId,
  projectName,
}: {
  workspaceId: string;
  projectId: string;
  projectName: string;
}) {
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const matches = typed.trim() === projectName;

  function onDelete() {
    setError(null);
    startTransition(async () => {
      const result = await deleteProject(workspaceId, projectId, { confirmName: typed });
      if (result && "error" in result && result.error) setError(result.error);
    });
  }

  return (
    <div className="card danger-card">
      <h2>Delete project</h2>
      <p className="muted small">
        This permanently deletes <strong>{projectName}</strong> and all of its tasks. It can&apos;t be undone.
      </p>
      {error && <p className="error">{error}</p>}
      <label>
        Type <strong>{projectName}</strong> to confirm
        <input value={typed} onChange={(e) => setTyped(e.target.value)} aria-label="Confirm project name" />
      </label>
      <div style={{ marginTop: "0.9rem" }}>
        <button type="button" className="danger-button" disabled={!matches || pending} onClick={onDelete}>
          {pending ? "Deleting..." : "Delete this project"}
        </button>
      </div>
    </div>
  );
}
