import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";

const FEATURES = [
  {
    icon: "▦",
    title: "Workspaces for every team",
    text: "Keep each team, client, or goal in its own workspace, with its own members and projects.",
  },
  {
    icon: "◫",
    title: "Projects and tasks",
    text: "Break work into projects, then add tasks with descriptions and due dates.",
  },
  {
    icon: "⇄",
    title: "List and Board views",
    text: "See everything as a table, or move tasks across To do, In progress, and Done on a board.",
  },
  {
    icon: "✉",
    title: "Invite your team",
    text: "Send an invite link to a teammate. They join with the email you invited, and you choose Member or Owner.",
  },
  {
    icon: "⚙",
    title: "Simple workspace settings",
    text: "Owners rename workspaces, manage members and pending invites, and remove a workspace when it's no longer needed.",
  },
  {
    icon: "⚡",
    title: "Fast and private",
    text: "Pages load quickly. Only members can see a workspace, and passwords are stored securely.",
  },
];

const STEPS = [
  {
    title: "Create your free account",
    text: "Sign up with your name, email, and a password of at least 8 characters.",
  },
  {
    title: "Create a workspace",
    text: "Name it after your team, client, or goal. You become its owner.",
  },
  {
    title: "Add projects and tasks",
    text: "Create a project, then add tasks with a title, a description, and an optional due date.",
  },
  {
    title: "Track progress",
    text: "Change a task's status as work moves forward. Switch between List and Board to see it your way.",
  },
  {
    title: "Invite your team",
    text: "Open Members, enter a teammate's email, and copy the invite link to send them.",
  },
];

const FAQS = [
  {
    q: "Do I need to install anything?",
    a: "No. TaskFlow runs in your web browser on a computer, tablet, or phone.",
  },
  {
    q: "Who can see my workspace?",
    a: "Only people who have joined the workspace. Invites are tied to a specific email address, and each link works once.",
  },
  {
    q: "Can I change my mind later?",
    a: "Yes. Rename a workspace, change task statuses, edit or delete tasks, and remove members at any time. Owners can also delete a workspace.",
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
        <nav className="landing-links" aria-label="Page sections">
          <a href="#features">Features</a>
          <a href="#how-it-works">How it works</a>
          <a href="#faq">FAQ</a>
        </nav>
        <div className="userbox">
          <Link href="/login">Log in</Link>
          <Link href="/signup" className="btn">
            Get started
          </Link>
        </div>
      </header>

      <section className="hero">
        <div className="hero-text">
          <span className="eyebrow">Work management for teams</span>
          <h1>
            Plan work. <span className="gradient-text">Ship faster.</span>
          </h1>
          <p className="lede">
            TaskFlow is a simple, fast way to organise your team&apos;s projects and tasks. Create workspaces, track
            progress on a list or a board, and invite your teammates, all in one place.
          </p>
          <div className="hero-actions">
            <Link href="/signup" className="btn btn-lg">
              Create free account
            </Link>
            <Link href="/login" className="btn btn-lg ghost">
              Log in
            </Link>
          </div>
          <p className="hero-note">No installation needed. Works in any modern browser.</p>
        </div>

        <BoardPreview />
      </section>

      <section id="features" className="section">
        <div className="section-head">
          <span className="eyebrow">What TaskFlow does</span>
          <h2>Everything a team needs to stay on track</h2>
          <p>Start small, then grow your workspace as your team grows.</p>
        </div>
        <div className="features">
          {FEATURES.map((f) => (
            <div key={f.title} className="feature">
              <div className="feature-icon" aria-hidden="true">
                {f.icon}
              </div>
              <h3>{f.title}</h3>
              <p>{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="how-it-works" className="section section-tint">
        <div className="section-head">
          <span className="eyebrow">How to use it</span>
          <h2>Up and running in five steps</h2>
          <p>From sign-up to a shared board, it takes a few minutes.</p>
        </div>
        <ol className="steps">
          {STEPS.map((s, i) => (
            <li key={s.title} className="step">
              <span className="step-num">{i + 1}</span>
              <div>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section id="faq" className="section">
        <div className="section-head">
          <span className="eyebrow">Questions</span>
          <h2>Good to know</h2>
        </div>
        <div className="faq">
          {FAQS.map((f) => (
            <details key={f.q} className="faq-item">
              <summary>{f.q}</summary>
              <p>{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="cta-band">
        <h2>Ready to get your team organised?</h2>
        <p>Create your free account and set up your first workspace in minutes.</p>
        <div className="hero-actions">
          <Link href="/signup" className="btn btn-lg btn-light">
            Create free account
          </Link>
          <Link href="/login" className="btn btn-lg btn-outline-light">
            Log in
          </Link>
        </div>
      </section>

      <footer className="footer">
        <span>© {new Date().getFullYear()} TaskFlow</span>
        <span className="footer-links">
          <Link href="/login">Log in</Link>
          <Link href="/signup">Sign up</Link>
        </span>
      </footer>
    </div>
  );
}

// A static picture of the board view, so visitors can see the product before signing up.
function BoardPreview() {
  const columns = [
    {
      title: "To do",
      count: 2,
      cards: [
        { t: "Draft launch plan", d: "Dec 20", tone: "a" },
        { t: "Write onboarding emails", d: "Dec 22", tone: "b" },
      ],
    },
    {
      title: "In progress",
      count: 1,
      cards: [{ t: "Design homepage", d: "Dec 18", tone: "c" }],
    },
    {
      title: "Done",
      count: 2,
      cards: [
        { t: "Set up workspace", d: "Dec 10", tone: "d" },
        { t: "Invite the team", d: "Dec 12", tone: "d" },
      ],
    },
  ];

  return (
    <div className="preview" aria-label="Preview of the TaskFlow board view">
      <div className="preview-bar">
        <span className="dot" />
        <span className="dot" />
        <span className="dot" />
        <span className="preview-title">Website launch</span>
        <span className="preview-tabs">
          <span className="preview-tab">List</span>
          <span className="preview-tab active">Board</span>
        </span>
      </div>
      <div className="preview-board">
        {columns.map((col) => (
          <div key={col.title} className="preview-col">
            <div className="preview-col-head">
              {col.title} <span>{col.count}</span>
            </div>
            {col.cards.map((c) => (
              <div key={c.t} className="preview-card">
                <strong>{c.t}</strong>
                <span className="preview-due">Due {c.d}</span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
