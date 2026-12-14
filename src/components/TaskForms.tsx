"use client";

import { useState, useTransition, type FormEvent } from "react";
import {
  createProject,
  createTask,
  createWorkspace,
  deleteTask,
  updateTaskAssignee,
  updateTaskStatus,
} from "@/app/actions";
import { STATUSES, STATUS_LABEL, type Status } from "@/lib/tasks";

export type Member = { id: string; name: string };

function valueOf(form: HTMLFormElement, name: string): string {
  const el = form.elements.namedItem(name);
  return el instanceof HTMLInputElement || el instanceof HTMLSelectElement ? el.value : "";
}

export function CreateWorkspaceForm() {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setError(null);
    startTransition(async () => {
      const result = await createWorkspace({ name: valueOf(form, "name") });
      if (result?.error) setError(result.error);
    });
  }

  return (
    <form onSubmit={onSubmit} className="card form-row">
      {error && <p className="error">{error}</p>}
      <input name="name" placeholder="New workspace name" required maxLength={80} />
      <button type="submit" disabled={pending}>
        Create workspace
      </button>
    </form>
  );
}

export function CreateProjectForm({ workspaceId }: { workspaceId: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setError(null);
    startTransition(async () => {
      const result = await createProject(workspaceId, { name: valueOf(form, "name") });
      if (result?.error) setError(result.error);
      else form.reset();
    });
  }

  return (
    <form onSubmit={onSubmit} className="card form-row">
      {error && <p className="error">{error}</p>}
      <input name="name" placeholder="New project name" required maxLength={100} />
      <button type="submit" disabled={pending}>
        Create project
      </button>
    </form>
  );
}

export function CreateTaskForm({
  workspaceId,
  projectId,
  members,
}: {
  workspaceId: string;
  projectId: string;
  members: Member[];
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setError(null);
    startTransition(async () => {
      const result = await createTask(workspaceId, projectId, {
        title: valueOf(form, "title"),
        description: valueOf(form, "description"),
        assigneeId: valueOf(form, "assignee"),
        startDate: valueOf(form, "start_date"),
        dueDate: valueOf(form, "due_date"),
      });
      if (result?.error) setError(result.error);
      else form.reset();
    });
  }

  return (
    <form onSubmit={onSubmit} className="card task-form">
      {error && <p className="error">{error}</p>}
      <div className="form-row">
        <input name="title" placeholder="Add a task..." required maxLength={200} />
        <input name="description" placeholder="Description (optional)" maxLength={2000} />
      </div>
      <div className="form-row">
        <label className="field-inline">
          Assignee
          <select name="assignee" defaultValue="">
            <option value="">Unassigned</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field-inline">
          Start
          <input name="start_date" type="date" />
        </label>
        <label className="field-inline">
          Due
          <input name="due_date" type="date" />
        </label>
        <button type="submit" disabled={pending}>
          Add task
        </button>
      </div>
    </form>
  );
}

export function StatusForm({
  workspaceId,
  projectId,
  taskId,
  status,
}: {
  workspaceId: string;
  projectId: string;
  taskId: string;
  status: Status;
}) {
  const [pending, startTransition] = useTransition();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    startTransition(async () => {
      await updateTaskStatus(workspaceId, projectId, { taskId, status: valueOf(form, "status") });
    });
  }

  return (
    <form onSubmit={onSubmit} className="inline-form">
      <select name="status" defaultValue={status} aria-label="Status" disabled={pending}>
        {STATUSES.map((s) => (
          <option key={s} value={s}>
            {STATUS_LABEL[s]}
          </option>
        ))}
      </select>
      <button type="submit" className="ghost" disabled={pending}>
        Save
      </button>
    </form>
  );
}

export function AssigneeForm({
  workspaceId,
  projectId,
  taskId,
  assigneeId,
  members,
}: {
  workspaceId: string;
  projectId: string;
  taskId: string;
  assigneeId: string | null;
  members: Member[];
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setError(null);
    startTransition(async () => {
      const result = await updateTaskAssignee(workspaceId, projectId, {
        taskId,
        assigneeId: valueOf(form, "assignee"),
      });
      if (result?.error) setError(result.error);
    });
  }

  return (
    <form onSubmit={onSubmit} className="inline-form">
      {error && <span className="error small">{error}</span>}
      <select name="assignee" defaultValue={assigneeId ?? ""} aria-label="Assignee" disabled={pending}>
        <option value="">Unassigned</option>
        {members.map((m) => (
          <option key={m.id} value={m.id}>
            {m.name}
          </option>
        ))}
      </select>
      <button type="submit" className="ghost" disabled={pending}>
        Save
      </button>
    </form>
  );
}

export function DeleteTaskButton({
  workspaceId,
  projectId,
  taskId,
}: {
  workspaceId: string;
  projectId: string;
  taskId: string;
}) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      className="ghost danger"
      disabled={pending}
      onClick={() => startTransition(() => deleteTask(workspaceId, projectId, { taskId }).then(() => undefined))}
    >
      Delete
    </button>
  );
}
