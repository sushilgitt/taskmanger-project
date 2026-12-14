import Link from "next/link";
import { logOut } from "@/app/actions";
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
          <form action={logOut}>
            <button type="submit" className="ghost">
              Log out
            </button>
          </form>
        </div>
      </header>
      {children}
    </>
  );
}
