"use client";

import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { deleteTask, updateTask } from "@/app/actions";
import type { Member } from "@/components/TaskForms";
import { STATUSES, STATUS_LABEL, type Status } from "@/lib/tasks";

export type DialogTask = {
  id: string;
  title: string;
  description: string;
  status: Status;
  start_date: string | null;
  due_date: string | null;
  assignee_id: string | null;
};

// The task title is the trigger. Clicking it opens a dialog pre-filled with the task's details.
export function TaskDialog({
  workspaceId,
  projectId,
  task,
  members,
  context,
}: {
  workspaceId: string;
  projectId: string;
  task: DialogTask;
  members: Member[];
  context?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <>
      <button type="button" className="task-open" onClick={() => setOpen(true)}>
        {task.title}
      </button>
      <dialog
        ref={ref}
        className="task-dialog"
        aria-label="Task details"
        onClose={() => setOpen(false)}
        onClick={(event) => {
          // A click on the dialog box itself (not its contents) is a click on the backdrop.
          if (event.target === ref.current) setOpen(false);
        }}
      >
        {open && (
          <TaskDialogBody
            workspaceId={workspaceId}
            projectId={projectId}
            task={task}
            members={members}
            context={context}
            onClose={() => setOpen(false)}
          />
        )}
      </dialog>
    </>
  );
}

function TaskDialogBody({
  workspaceId,
  projectId,
  task,
  members,
  context,
  onClose,
}: {
  workspaceId: string;
  projectId: string;
  task: DialogTask;
  members: Member[];
  context?: string;
  onClose: () => void;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [status, setStatus] = useState<Status>(task.status);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  // Reads every field from the form and saves. Closes the dialog unless only the status changed.
  function save(nextStatus: Status, closeAfter: boolean) {
    const form = formRef.current;
    if (!form) return;
    const data = new FormData(form);
    const text = (name: string) => String(data.get(name) ?? "");
    setError(null);
    startTransition(async () => {
      const result = await updateTask(workspaceId, projectId, {
        taskId: task.id,
        title: text("title"),
        description: text("description"),
        status: nextStatus,
        assigneeId: text("assignee"),
        startDate: text("start_date"),
        dueDate: text("due_date"),
      });
      if (result?.error) setError(result.error);
      else if (closeAfter) onClose();
    });
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    save(status, true);
  }

  function toggleComplete() {
    const next: Status = status === "done" ? "todo" : "done";
    setStatus(next);
    save(next, false);
  }

  function onDelete() {
    if (!window.confirm(`Delete "${task.title}"? This cannot be undone.`)) return;
    startTransition(async () => {
      const result = await deleteTask(workspaceId, projectId, { taskId: task.id });
      if (result?.error) setError(result.error);
      else onClose();
    });
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} className="task-dialog-inner">
      <header className="task-dialog-head">
        <button
          type="button"
          className={status === "done" ? "task-complete is-done" : "task-complete"}
          onClick={toggleComplete}
          disabled={pending}
        >
          {status === "done" ? "✓ Completed" : "Mark complete"}
        </button>
        {context && <span className="muted small">{context}</span>}
        <button type="button" className="task-dialog-close" onClick={onClose} aria-label="Close">
          ×
        </button>
      </header>

      {error && <p className="error">{error}</p>}

      <input
        name="title"
        className="task-dialog-title"
        defaultValue={task.title}
        required
        maxLength={200}
        aria-label="Task name"
      />

      <dl className="task-fields">
        <div>
          <dt>Assignee</dt>
          <dd>
            <select name="assignee" defaultValue={task.assignee_id ?? ""} aria-label="Assignee">
              <option value="">Unassigned</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </dd>
        </div>
        <div>
          <dt>Start date</dt>
          <dd>
            <input type="date" name="start_date" defaultValue={task.start_date ?? ""} aria-label="Start date" />
          </dd>
        </div>
        <div>
          <dt>Due date</dt>
          <dd>
            <input type="date" name="due_date" defaultValue={task.due_date ?? ""} aria-label="Due date" />
          </dd>
        </div>
        <div>
          <dt>Status</dt>
          <dd>
            <select
              name="status"
              value={status}
              onChange={(event) => setStatus(event.target.value as Status)}
              aria-label="Status"
            >
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABEL[s]}
                </option>
              ))}
            </select>
          </dd>
        </div>
      </dl>

      <label className="task-desc-label">
        <span>Description</span>
        <textarea
          name="description"
          defaultValue={task.description}
          maxLength={2000}
          rows={5}
          placeholder="Add more detail to this task"
        />
      </label>

      <footer className="task-dialog-foot">
        <button type="button" className="ghost danger" onClick={onDelete} disabled={pending}>
          Delete
        </button>
        <button type="submit" disabled={pending}>
          Save changes
        </button>
      </footer>
    </form>
  );
}
