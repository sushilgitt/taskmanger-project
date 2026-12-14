import Link from "next/link";
import { createWorkspace } from "@/app/actions";
import { requireUser } from "@/lib/auth";
import { pool } from "@/lib/db";

export default async function WorkspacesPage() {
  const user = await requireUser();
  const { rows } = await pool.query<{ id: string; name: string; role: string }>(
    `select w.id, w.name, m.role
       from workspaces w
       join workspace_members m on m.workspace_id = w.id
      where m.user_id = $1
      order by w.created_at`,
    [user.id],
  );

  return (
    <main className="container">
      <h1>Your workspaces</h1>

      {rows.length === 0 && <p className="muted">No workspaces yet. Create your first one below.</p>}

      <div className="grid">
        {rows.map((w) => (
          <Link key={w.id} href={`/w/${w.id}`} className="card link-card">
            <strong>{w.name}</strong>
            <span className="muted">{w.role}</span>
          </Link>
        ))}
      </div>

      <form action={createWorkspace} className="card form-row">
        <input name="name" placeholder="New workspace name" required maxLength={80} />
        <button type="submit">Create workspace</button>
      </form>
    </main>
  );
}
