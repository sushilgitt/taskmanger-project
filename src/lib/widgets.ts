import { cookies } from "next/headers";

// Extra cards the user can show on Home. My tasks and Projects are always shown.
export const HOME_WIDGETS = [
  { id: "workspaces", label: "Your workspaces" },
  { id: "portfolio", label: "Portfolio progress" },
] as const;

export const HOME_WIDGET_COOKIE = "home_widgets";

export function isHomeWidget(id: string): boolean {
  return HOME_WIDGETS.some((w) => w.id === id);
}

export async function readHomeWidgets(): Promise<string[]> {
  const raw = (await cookies()).get(HOME_WIDGET_COOKIE)?.value ?? "";
  return raw.split(",").filter(isHomeWidget);
}
