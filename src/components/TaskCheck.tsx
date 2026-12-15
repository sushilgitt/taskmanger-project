"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { updateTaskStatus } from "@/app/actions";

// Round check button. Open task -> done. Done task -> back to To do.
export function TaskCheck({
  workspaceId,
  projectId,
  taskId,
  done,
  title,
}: {
  workspaceId: string;
  projectId: string;
  taskId: string;
  done: boolean;
  title: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function toggle() {
    startTransition(async () => {
      await updateTaskStatus(workspaceId, projectId, { taskId, status: done ? "todo" : "done" });
      router.refresh();
    });
  }

  return (
    <button
      type="button"
      className={`check-btn${done ? " is-done" : ""}`}
      aria-pressed={done}
      aria-label={done ? `Mark "${title}" as not done` : `Mark "${title}" as done`}
      title={done ? "Move back to open" : "Mark as done"}
      disabled={pending}
      onClick={toggle}
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        {done && <path d="M8 12l3 3 5-6" strokeLinecap="round" strokeLinejoin="round" />}
      </svg>
    </button>
  );
}
