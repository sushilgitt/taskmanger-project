import Link from "next/link";
import { LogoutButton } from "@/components/AuthForms";
import { requireUser } from "@/lib/auth";

// Every page inside (app) requires a logged-in user.
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();

  return (
    <>
      <header className="topbar">
        <Link href="/app" className="brand">
          TaskFlow
        </Link>
        <div className="userbox">
          <span className="muted">{user.name}</span>
          <LogoutButton />
        </div>
      </header>
      {children}
    </>
  );
}
