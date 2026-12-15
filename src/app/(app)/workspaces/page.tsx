import Link from "next/link";
import { CreateWorkspaceForm } from "@/components/TaskForms";
import { requireUser } from "@/lib/auth";
import { getSidebarData } from "@/lib/nav";

// Workspaces you belong to, and a form to create a new one.
export default async function WorkspacesPage() {
  const user = await requireUser();
  const { workspaces } = await getSidebarData(user.id);

  return (
    <main className="container">
      <h1>Workspaces</h1>

      <section className="card workspaces-card" aria-labelledby="workspaces-heading">
        <h2 id="workspaces-heading">Your workspaces</h2>
        {workspaces.length === 0 && <p className="muted">No workspaces yet. Create your first one below.</p>}
        <div className="grid">
          {workspaces.map((w) => (
            <Link key={w.id} href={`/w/${w.id}`} className="card link-card">
              <strong>{w.name}</strong>
              <span className="muted">{w.role}</span>
            </Link>
          ))}
        </div>
      </section>

      <div id="new-workspace">
        <CreateWorkspaceForm />
      </div>
    </main>
  );
}
