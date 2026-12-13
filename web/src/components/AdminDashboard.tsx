"use client";

import { FormEvent, useMemo, useState } from "react";
import Link from "next/link";
import { CommandShell } from "@/components/CommandShell";
import { dashboardKpis, type ProjectSummary } from "@/lib/dashboard";
import type { Project, PublicUser } from "@/lib/platform-types";

type ProjectCard = Project & { summary: ProjectSummary };

export function AdminDashboard({
  initiallyAuthed,
  initialUser,
  initialProjects,
}: {
  initiallyAuthed: boolean;
  initialUser: PublicUser | null;
  initialProjects: ProjectCard[];
}) {
  const [authed, setAuthed] = useState(initiallyAuthed);
  const [user, setUser] = useState<PublicUser | null>(initialUser);
  const [projects, setProjects] = useState(initialProjects);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const canManageUsers = useMemo(
    () => user?.role === "super_admin",
    [user]
  );

  const kpis = useMemo(
    () => dashboardKpis(projects.map((p) => p.summary)),
    [projects]
  );

  async function refreshProjects() {
    const res = await fetch("/api/projects", { cache: "no-store" });
    if (!res.ok) return;
    const data = (await res.json()) as { projects: ProjectCard[] };
    setProjects(data.projects || []);
  }

  async function login(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: email.trim() || undefined,
        password,
      }),
    });
    setBusy(false);
    if (!res.ok) {
      setError("Invalid login");
      return;
    }
    const data = (await res.json()) as { user?: PublicUser };
    setAuthed(true);
    setUser(data.user || null);
    setPassword("");
    setMessage("Logged in");
    await refreshProjects();
  }

  if (!authed) {
    return (
      <div className="admin-shell">
        <form className="login-card" onSubmit={login}>
          <img
            className="brand-logo brand-logo-login"
            src="/genesis-logo.png"
            alt="Genesis Engineering Ltd."
            width={240}
            height={72}
          />
          <p className="eyebrow">Workplan Platform</p>
          <h1>Admin login</h1>
          <p className="hint">
            Email + password, or password only (legacy admin).
          </p>
          <label>
            Email
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@genesis.local"
              autoFocus
            />
          </label>
          <label>
            Password
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </label>
          {error && <p className="error">{error}</p>}
          <button type="submit" disabled={busy}>
            {busy ? "Checking..." : "Login"}
          </button>
          <a href="/aarong">← Back to /aarong</a>
        </form>
      </div>
    );
  }

  return (
    <CommandShell
      user={user}
      canManageUsers={canManageUsers}
      activeNav="overview"
    >
      <header className="cmd-head">
        <div>
          <p className="eyebrow">Operations</p>
          <h1>Command center</h1>
        </div>
        <div className="cmd-head-actions">
          <Link className="cmd-text-link" href="/admin/projects">
            Open projects
          </Link>
        </div>
      </header>

      {(message || error) && (
        <p className={error ? "error banner" : "ok banner"}>
          {error || message}
        </p>
      )}

      <section className="cmd-kpis" aria-label="KPI summary">
        <article className="cmd-kpi">
          <em>Overall</em>
          <strong>{kpis.overall}%</strong>
        </article>
        <article className="cmd-kpi">
          <em>Active</em>
          <strong>{kpis.inProgress}</strong>
        </article>
        <article className="cmd-kpi warn">
          <em>Paused</em>
          <strong>{kpis.paused}</strong>
        </article>
        <article className="cmd-kpi danger">
          <em>Overdue</em>
          <strong>{kpis.overdue}</strong>
        </article>
        <article className="cmd-kpi">
          <em>Projects</em>
          <strong>{kpis.projects}</strong>
        </article>
        <article className="cmd-kpi ok">
          <em>Done</em>
          <strong>
            {kpis.done}/{kpis.tasks}
          </strong>
        </article>
      </section>

      <section className="cmd-panel">
        <div className="cmd-panel-head">
          <h2>Quick links</h2>
        </div>
        <div className="cmd-quick-links">
          <Link href="/admin/projects">All projects list →</Link>
          {canManageUsers && <Link href="/admin/users">Users & access →</Link>}
          <a href="/aarong" target="_blank" rel="noreferrer">
            Public /aarong →
          </a>
        </div>
      </section>
    </CommandShell>
  );
}
