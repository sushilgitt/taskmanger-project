import { AppShell } from "@/components/AppShell";
import { requireUser } from "@/lib/auth";
import { getSidebarData } from "@/lib/nav";

// Every page inside (app) requires a logged-in user and shares the same shell.
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const { workspaces, projects } = await getSidebarData(user.id);

  return (
    <AppShell
      userName={user.name}
      userEmail={user.email}
      workspaces={workspaces}
      projects={projects}
    >
      {children}
    </AppShell>
  );
}
