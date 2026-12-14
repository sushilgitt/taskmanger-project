import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";

const FEATURES = [
  {
    icon: "▦",
    title: "Board and list views",
    text: "See every task as a list or a board. Switch views in one click.",
  },
  {
    icon: "⚡",
    title: "Fast by default",
    text: "Pages load quickly and updates appear right away, so the team never waits.",
  },
  {
    icon: "◎",
    title: "Organised workspaces",
    text: "Group projects into workspaces for each team, client, or goal.",
  },
];

export default async function HomePage() {
  const user = await getCurrentUser();
  if (user) redirect("/app");

  return (
    <div className="landing">
      <header className="landing-nav">
        <Link href="/" className="brand">
          TaskFlow
        </Link>
        <div className="userbox">
          <Link href="/login">Log in</Link>
          <Link href="/signup" className="btn">
            Get started
          </Link>
        </div>
      </header>

      <section className="hero">
        <h1>
          Plan work. <span className="gradient-text">Ship faster.</span>
        </h1>
        <div className="hero-copy">
          <p>TaskFlow keeps your team&apos;s projects, tasks, and deadlines in one fast, clear place.</p>
          <div className="hero-actions">
            <Link href="/signup" className="btn btn-lg">
              Create free account
            </Link>
            <Link href="/login" className="btn btn-lg ghost">
              Log in
            </Link>
          </div>
        </div>
      </section>

      <section className="features">
        {FEATURES.map((f) => (
          <div key={f.title} className="feature">
            <div className="feature-icon" aria-hidden="true">
              {f.icon}
            </div>
            <h3>{f.title}</h3>
            <p>{f.text}</p>
          </div>
        ))}
      </section>

      <footer className="footer">© {new Date().getFullYear()} TaskFlow</footer>
    </div>
  );
}
