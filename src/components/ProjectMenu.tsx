import Link from "next/link";
import { CopyLinkButton } from "@/components/CopyLinkButton";

// The ⋯ menu on a project row. Options that need no extra data are shown to everyone;
// editing is shown to workspace owners only.
export function ProjectMenu({
  workspaceId,
  projectId,
  name,
  isOwner,
}: {
  workspaceId: string;
  projectId: string;
  name: string;
  isOwner: boolean;
}) {
  const base = `/w/${workspaceId}/p/${projectId}`;
  return (
    <details className="menu card-menu project-menu">
      <summary className="more" aria-label={`Options for ${name}`}>
        ⋯
      </summary>
      <div className="menu-panel" role="menu">
        <Link href={base} role="menuitem">
          Open project
        </Link>
        <CopyLinkButton path={base} />
        <Link href={`${base}#team`} role="menuitem">
          Manage team
        </Link>
        {isOwner && (
          <Link href={`${base}#project-settings`} role="menuitem">
            Edit project details
          </Link>
        )}
      </div>
    </details>
  );
}
