import Link from "next/link";
import { notFound } from "next/navigation";
import { CreateProjectForm } from "@/components/TaskForms";
import { isUuid } from "@/lib/access";
import { requireUser } from "@/lib/auth";
import { pool } from "@/lib/db";
import { getWorkspaceRole } from "@/lib/invites";

export default async function WorkspacePage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const user = await requireUser();
  const { workspaceId } = await params;
  // One lookup gives both the access check (role is null for non-members) and the role.
  if (!isUuid(workspaceId)) notFound();
  const role = await getWorkspaceRole(workspaceId, user.id);
  if (!role) notFound();

  const [{ rows: [workspace] }, { rows: projects }] = await Promise.all([
    pool.query<{ name: string }>("select name from workspaces where id = $1", [workspaceId]),
    // Owners see every project. Members see only the projects they were added to.
    pool.query<{ id: string; name: string; task_count: number }>(
      `select p.id, p.name, count(t.id)::int as task_count
         from projects p
         left join tasks t on t.project_id = p.id
        where p.workspace_id = $1
          and (
            exists (select 1 from workspace_members m
                     where m.workspace_id = p.workspace_id and m.user_id = $2 and m.role = 'owner')
            or exists (select 1 from project_members pm where pm.project_id = p.id and pm.user_id = $2)
          )
        group by p.id
        order by p.created_at`,
      [workspaceId, user.id],
    ),
  ]);

  return (
    <main className="container">
      <nav className="crumbs">
        <Link href="/app">Workspaces</Link> / <span>{workspace.name}</span>
      </nav>
      <h1>{workspace.name}</h1>

      {projects.length === 0 && (
        <p className="muted">
          {role === "owner"
            ? "No projects yet. Create one below."
            : "You aren't on any projects in this workspace yet. Ask an owner to add you to a project."}
        </p>
      )}

      <div className="grid">
        {projects.map((p) => (
          <Link key={p.id} href={`/w/${workspaceId}/p/${p.id}`} className="card link-card">
            <strong>{p.name}</strong>
            <span className="muted">{p.task_count} tasks</span>
          </Link>
        ))}
      </div>

      <div id="new-project">
        <CreateProjectForm workspaceId={workspaceId} />
      </div>
    </main>
  );
}
