import Link from "next/link";
import { notFound } from "next/navigation";
import { DeleteWorkspaceForm, RenameWorkspaceForm } from "@/components/WorkspaceForms";
import { isUuid } from "@/lib/access";
import { requireUser } from "@/lib/auth";
import { pool } from "@/lib/db";
import { getWorkspaceRole } from "@/lib/invites";

export default async function WorkspaceSettingsPage({ params }: { params: Promise<{ workspaceId: string }> }) {
  const user = await requireUser();
  const { workspaceId } = await params;
  if (!isUuid(workspaceId)) notFound();

  const role = await getWorkspaceRole(workspaceId, user.id);
  if (!role) notFound();

  const { rows: [workspace] } = await pool.query<{ name: string }>("select name from workspaces where id = $1", [
    workspaceId,
  ]);
  if (!workspace) notFound();

  const isOwner = role === "owner";

  return (
    <main className="container">
      <nav className="crumbs">
        <Link href="/app">Workspaces</Link> / <Link href={`/w/${workspaceId}`}>{workspace.name}</Link> /{" "}
        <span>Settings</span>
      </nav>
      <h1>Workspace settings</h1>

      {isOwner ? (
        <>
          <RenameWorkspaceForm workspaceId={workspaceId} currentName={workspace.name} />
          <DeleteWorkspaceForm workspaceId={workspaceId} workspaceName={workspace.name} />
        </>
      ) : (
        <div className="card">
          <p className="muted">Only workspace owners can change these settings.</p>
        </div>
      )}
    </main>
  );
}
