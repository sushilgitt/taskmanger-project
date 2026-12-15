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

export function timeline(t: { start_date: string | null; due_date: string | null }): string {
  if (t.start_date && t.due_date) return `${t.start_date} → ${t.due_date}`;
  if (t.due_date) return `Due ${t.due_date}`;
  if (t.start_date) return `Starts ${t.start_date}`;
  return "—";
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// Short date for Home, such as "Dec 16". Built by hand so the server's time zone can't shift it.
function shortDate(value: string): string {
  const [, month, day] = value.split("-").map(Number);
  return `${MONTHS[month - 1]} ${day}`;
}

export function dateRange(t: { start_date: string | null; due_date: string | null }): string {
  if (t.start_date && t.due_date) return `${shortDate(t.start_date)} – ${shortDate(t.due_date)}`;
  if (t.due_date) return `Due ${shortDate(t.due_date)}`;
  if (t.start_date) return `Starts ${shortDate(t.start_date)}`;
  return "";
}
