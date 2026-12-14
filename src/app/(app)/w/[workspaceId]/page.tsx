import Link from "next/link";
import { notFound } from "next/navigation";
import { createProject } from "@/app/actions";
import { canAccessWorkspace } from "@/lib/access";
import { requireUser } from "@/lib/auth";
import { pool } from "@/lib/db";

export default async function WorkspacePage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const user = await requireUser();
  const { workspaceId } = await params;
  if (!(await canAccessWorkspace(workspaceId, user.id))) notFound();

  const [{ rows: [workspace] }, { rows: projects }] = await Promise.all([
    pool.query<{ name: string }>("select name from workspaces where id = $1", [workspaceId]),
    pool.query<{ id: string; name: string; task_count: number }>(
      `select p.id, p.name, count(t.id)::int as task_count
         from projects p
         left join tasks t on t.project_id = p.id
        where p.workspace_id = $1
        group by p.id
        order by p.created_at`,
      [workspaceId],
    ),
  ]);

  return (
    <main className="container">
      <nav className="crumbs">
        <Link href="/app">Workspaces</Link> / <span>{workspace.name}</span>
      </nav>
      <h1>{workspace.name}</h1>

      {projects.length === 0 && <p className="muted">No projects yet. Create one below.</p>}

      <div className="grid">
        {projects.map((p) => (
          <Link key={p.id} href={`/w/${workspaceId}/p/${p.id}`} className="card link-card">
            <strong>{p.name}</strong>
            <span className="muted">{p.task_count} tasks</span>
          </Link>
        ))}
      </div>

      <form action={createProject.bind(null, workspaceId)} className="card form-row">
        <input name="name" placeholder="New project name" required maxLength={100} />
        <button type="submit">Create project</button>
      </form>
    </main>
  );
}
