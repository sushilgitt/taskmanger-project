export const STATUSES = ["todo", "doing", "done"] as const;
export type Status = (typeof STATUSES)[number];

export const STATUS_LABEL: Record<Status, string> = {
  todo: "To do",
  doing: "In progress",
  done: "Done",
};

export function isStatus(value: string): value is Status {
  return (STATUSES as readonly string[]).includes(value);
}

export type Task = {
  id: string;
  title: string;
  description: string;
  status: Status;
  start_date: string | null;
  due_date: string | null;
  assignee_id: string | null;
  assignee_name: string | null;
};
