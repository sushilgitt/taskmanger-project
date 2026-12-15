"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogoutButton } from "@/components/AuthForms";

type Props = { userName: string };

// Top navigation for logged-in pages. Highlights the section the user is in.
export function AppNav({ userName }: Props) {
  const pathname = usePathname();
  const workspaceMatch = pathname.match(/^\/w\/([0-9a-f-]{36})/i);
  const workspaceId = workspaceMatch?.[1];
  const onWorkspaces = pathname === "/app";
  const onMyTasks = pathname === "/my-tasks";

  return (
    <header className="topbar">
      <div className="topbar-left">
        <Link href="/app" className="brand">
          TaskFlow
        </Link>
        <nav className="nav-links" aria-label="Main">
          <Link href="/app" className={`nav-link${onWorkspaces ? " active" : ""}`} aria-current={onWorkspaces ? "page" : undefined}>
            Workspaces
          </Link>
          <Link
            href="/my-tasks"
            className={`nav-link${onMyTasks ? " active" : ""}`}
            aria-current={onMyTasks ? "page" : undefined}
          >
            My tasks
          </Link>
          {workspaceId && (
            <Link
              href={`/w/${workspaceId}`}
              className={`nav-link${pathname === `/w/${workspaceId}` || pathname.includes("/p/") ? " active" : ""}`}
            >
              Projects
            </Link>
          )}
          {workspaceId && (
            <Link
              href={`/w/${workspaceId}/members`}
              className={`nav-link${pathname.endsWith("/members") ? " active" : ""}`}
            >
              Members
            </Link>
          )}
          {workspaceId && (
            <Link
              href={`/w/${workspaceId}/settings`}
              className={`nav-link${pathname.endsWith("/settings") ? " active" : ""}`}
            >
              Settings
            </Link>
          )}
        </nav>
      </div>

      <div className="userbox">
        <span className="avatar" aria-hidden="true">
          {userName.trim().charAt(0).toUpperCase() || "?"}
        </span>
        <span className="user-name">{userName}</span>
        <LogoutButton />
      </div>
    </header>
  );
}
