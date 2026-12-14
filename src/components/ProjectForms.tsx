"use client";

import { useState, useTransition, type FormEvent } from "react";
import { addProjectMember, removeProjectMember } from "@/app/actions";

export function AddProjectMemberForm({
  workspaceId,
  projectId,
  candidates,
}: {
  workspaceId: string;
  projectId: string;
  candidates: { id: string; name: string; email: string }[];
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const userId = (form.elements.namedItem("userId") as HTMLSelectElement).value;
    setError(null);
    startTransition(async () => {
      const result = await addProjectMember(workspaceId, projectId, { userId });
      if (result?.error) setError(result.error);
      else form.reset();
    });
  }

  if (candidates.length === 0) {
    return <p className="muted small">Everyone in this workspace is already on this project.</p>;
  }

  return (
    <form onSubmit={onSubmit} className="form-row">
      {error && <p className="error">{error}</p>}
      <select name="userId" required defaultValue="" aria-label="Workspace member to add">
        <option value="" disabled>
          Add a workspace member...
        </option>
        {candidates.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name} ({c.email})
          </option>
        ))}
      </select>
      <button type="submit" disabled={pending}>
        Add to project
      </button>
    </form>
  );
}

export function RemoveProjectMemberButton({
  workspaceId,
  projectId,
  userId,
}: {
  workspaceId: string;
  projectId: string;
  userId: string;
}) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      className="ghost danger"
      disabled={pending}
      onClick={() =>
        startTransition(() => removeProjectMember(workspaceId, projectId, { userId }).then(() => undefined))
      }
    >
      Remove
    </button>
  );
}
