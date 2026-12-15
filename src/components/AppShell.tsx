"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { LogoutButton } from "@/components/AuthForms";
import type { NavProject, NavWorkspace } from "@/lib/nav";

type Props = {
  userName: string;
  userEmail: string;
  workspaces: NavWorkspace[];
  projects: NavProject[];
  children: ReactNode;
};

// App frame used on every logged-in page: top bar, icon rail, and sidebar.
export function AppShell({ userName, userEmail, workspaces, projects, children }: Props) {
  const pathname = usePathname();
  const [toggled, setToggled] = useState(false);
  const [search, setSearch] = useState("");

  const workspaceId = pathname.match(/^\/w\/([0-9a-f-]{36})/i)?.[1];
  const inWorkspace = workspaceId !== undefined && workspaces.some((w) => w.id === workspaceId);
  const wsProjects = inWorkspace ? projects.filter((p) => p.workspace_id === workspaceId) : [];
  const query = search.trim().toLowerCase();
  const shownProjects = query ? wsProjects.filter((p) => p.name.toLowerCase().includes(query)) : wsProjects;
  const shownWorkspaces = query ? workspaces.filter((w) => w.name.toLowerCase().includes(query)) : workspaces;

  const is = (href: string) => (pathname === href ? " active" : "");
  const inProject = (wsId: string, projectId?: string) =>
    projectId
      ? pathname === `/w/${wsId}/p/${projectId}`
      : pathname === `/w/${wsId}` || pathname.startsWith(`/w/${wsId}/p/`);

  // Closing the overlay sidebar after a link is clicked (mobile).
  function closeOnLink(e: React.MouseEvent<HTMLElement>) {
    if ((e.target as HTMLElement).closest("a")) setToggled(false);
  }

  return (
    <div className={`app-shell${toggled ? " is-toggled" : ""}`}>
      <header className="topbar">
        <div className="topbar-left">
          <button
            type="button"
            className="icon-btn"
            aria-label="Toggle sidebar"
            aria-expanded={toggled}
            onClick={() => setToggled((v) => !v)}
          >
            <Icon name="menu" />
          </button>
          <Link href="/app" className="brand">
            TaskFlow
          </Link>
        </div>

        <div className="topbar-center">
          <input
            className="top-search"
            type="search"
            placeholder="Search projects and workspaces"
            aria-label="Search projects and workspaces"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="topbar-right">
          <details className="menu">
            <summary className="btn create-btn">
              <Icon name="plus" /> Create
            </summary>
            <div className="menu-panel" role="menu">
              <Link href="/app#new-workspace" role="menuitem">
                New workspace
              </Link>
              {inWorkspace && (
                <>
                  <Link href={`/w/${workspaceId}#new-project`} role="menuitem">
                    New project
                  </Link>
                  <Link href={`/w/${workspaceId}/members#invite`} role="menuitem">
                    Invite teammate
                  </Link>
                </>
              )}
              <Link href="/my-tasks" role="menuitem">
                View my tasks
              </Link>
            </div>
          </details>

          <details className="menu user-menu">
            <summary className="avatar-btn" aria-label={`Account menu for ${userName}`}>
              <span className="avatar" aria-hidden="true">
                {userName.trim().charAt(0).toUpperCase() || "?"}
              </span>
            </summary>
            <div className="menu-panel user-panel">
              <strong>{userName}</strong>
              <span className="muted small">{userEmail}</span>
              <LogoutButton />
            </div>
          </details>
        </div>
      </header>

      <div className="app-body">
        <nav className="rail" aria-label="Main">
          <RailLink href="/app" icon="home" label="Work" active={pathname === "/app"} />
          <RailLink href="/my-tasks" icon="check" label="My tasks" active={pathname === "/my-tasks"} />
          {inWorkspace && workspaceId && (
            <>
              <RailLink
                href={`/w/${workspaceId}`}
                icon="folder"
                label="Projects"
                active={inProject(workspaceId)}
              />
              <RailLink
                href={`/w/${workspaceId}/members`}
                icon="users"
                label="Members"
                active={pathname.endsWith("/members")}
              />
              <RailLink
                href={`/w/${workspaceId}/settings`}
                icon="gear"
                label="Settings"
                active={pathname.endsWith("/settings")}
              />
            </>
          )}
        </nav>

        <aside className="sidebar" onClick={closeOnLink} aria-label="Sidebar">
          <p className="side-title">Work</p>
          <SideLink href="/app" label="Home" active={pathname === "/app"} />
          <SideLink href="/my-tasks" label="My tasks" active={pathname === "/my-tasks"} />
          {inWorkspace && workspaceId && (
            <>
              <SideLink href={`/w/${workspaceId}`} label="Projects" active={inProject(workspaceId)} />
              <SideLink href={`/w/${workspaceId}/members`} label="Members" active={pathname.endsWith("/members")} />
              <SideLink href={`/w/${workspaceId}/settings`} label="Settings" active={pathname.endsWith("/settings")} />
            </>
          )}

          {inWorkspace && workspaceId && (
            <>
              <p className="side-title">Projects</p>
              {shownProjects.length === 0 && <p className="side-empty">No projects found.</p>}
              {shownProjects.map((p) => (
                <SideLink
                  key={p.id}
                  href={`/w/${workspaceId}/p/${p.id}`}
                  label={p.name}
                  active={inProject(workspaceId, p.id)}
                />
              ))}
            </>
          )}

          <p className="side-title">Workspaces</p>
          {shownWorkspaces.length === 0 && <p className="side-empty">No workspaces found.</p>}
          {shownWorkspaces.map((w) => (
            <SideLink
              key={w.id}
              href={`/w/${w.id}`}
              label={w.name}
              meta={w.role}
              active={w.id === workspaceId}
            />
          ))}

          <p className="side-title">Profile</p>
          <div className="side-profile">
            <span className="avatar" aria-hidden="true">
              {userName.trim().charAt(0).toUpperCase() || "?"}
            </span>
            <span>
              <strong>{userName}</strong>
              <span className="muted small">{userEmail}</span>
            </span>
          </div>
        </aside>

        <div className="app-main">{children}</div>
      </div>
    </div>
  );
}

function RailLink({ href, icon, label, active }: { href: string; icon: IconName; label: string; active: boolean }) {
  return (
    <Link href={href} className={`rail-link${active ? " active" : ""}`} aria-current={active ? "page" : undefined}>
      <Icon name={icon} />
      <span>{label}</span>
    </Link>
  );
}

function SideLink({ href, label, meta, active }: { href: string; label: string; meta?: string; active: boolean }) {
  return (
    <Link href={href} className={`side-link${active ? " active" : ""}`} aria-current={active ? "page" : undefined}>
      <span className="side-label">{label}</span>
      {meta && <span className="side-meta">{meta}</span>}
    </Link>
  );
}

type IconName = "menu" | "plus" | "home" | "check" | "folder" | "users" | "gear";

const ICON_PATHS: Record<IconName, string> = {
  menu: "M3 6h18M3 12h18M3 18h18",
  plus: "M12 5v14M5 12h14",
  home: "M3 11l9-8 9 8M5 10v10h14V10",
  check: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8 12l3 3 5-6",
  folder: "M3 6h6l2 2h10v11H3z",
  users: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c.8-3.3 3.3-5 6.5-5s5.7 1.7 6.5 5M17 11a2.5 2.5 0 1 0 0-5M17.5 15c2 .4 3.3 1.8 4 4",
  gear: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1",
};

function Icon({ name }: { name: IconName }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={ICON_PATHS[name]} />
    </svg>
  );
}
