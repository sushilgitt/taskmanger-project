import Link from "next/link";
import { notFound } from "next/navigation";
import { InviteForm, RemoveMemberButton, RevokeInviteButton } from "@/components/MemberForms";
import { requireUser } from "@/lib/auth";
import { isUuid } from "@/lib/access";
import { pool } from "@/lib/db";
import { getWorkspaceRole } from "@/lib/invites";

export default async function MembersPage({ params }: { params: Promise<{ workspaceId: string }> }) {
  const user = await requireUser();
  const { workspaceId } = await params;
  if (!isUuid(workspaceId)) notFound();

  const role = await getWorkspaceRole(workspaceId, user.id);
  if (!role) notFound();
  const isOwner = role === "owner";

  const [{ rows: [workspace] }, { rows: members }, { rows: invites }] = await Promise.all([
    pool.query<{ name: string }>("select name from workspaces where id = $1", [workspaceId]),
    pool.query<{ id: string; name: string; email: string; role: string }>(
      `select u.id, u.name, u.email, m.role
         from workspace_members m
         join users u on u.id = m.user_id
        where m.workspace_id = $1
        order by m.role = 'owner' desc, u.name`,
      [workspaceId],
    ),
    isOwner
      ? pool.query<{ id: string; email: string; role: string; expires_at: string }>(
          `select id, email, role, to_char(expires_at, 'YYYY-MM-DD') as expires_at
             from workspace_invites
            where workspace_id = $1 and accepted_at is null and expires_at > now()
            order by created_at desc`,
          [workspaceId],
        )
      : Promise.resolve({ rows: [] as { id: string; email: string; role: string; expires_at: string }[] }),
  ]);

  return (
    <main className="container">
      <nav className="crumbs">
        <Link href="/app">Workspaces</Link> / <Link href={`/w/${workspaceId}`}>{workspace.name}</Link> /{" "}
        <span>Members</span>
      </nav>
      <h1>Members</h1>
      <p className="muted">{members.length} in {workspace.name}</p>

      {isOwner && (
        <div id="invite">
          <InviteForm workspaceId={workspaceId} />
        </div>
      )}

      <div className="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Role</th>
              {isOwner && <th aria-label="Actions" />}
            </tr>
          </thead>
          <tbody>
            {members.map((m) => (
              <tr key={m.id}>
                <td>
                  <strong>{m.name}</strong>
                  {m.id === user.id && <span className="muted small"> (you)</span>}
                </td>
                <td className="muted">{m.email}</td>
                <td>
                  <span className={`role-badge ${m.role}`}>{m.role}</span>
                </td>
                {isOwner && (
                  <td>
                    {m.id !== user.id && <RemoveMemberButton workspaceId={workspaceId} userId={m.id} />}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {isOwner && invites.length > 0 && (
        <div className="card table-wrap">
          <table>
            <thead>
              <tr>
                <th>Pending invite</th>
                <th>Role</th>
                <th>Expires</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {invites.map((i) => (
                <tr key={i.id}>
                  <td>{i.email}</td>
                  <td>
                    <span className={`role-badge ${i.role}`}>{i.role}</span>
                  </td>
                  <td className="muted">{i.expires_at}</td>
                  <td>
                    <RevokeInviteButton workspaceId={workspaceId} inviteId={i.id} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
