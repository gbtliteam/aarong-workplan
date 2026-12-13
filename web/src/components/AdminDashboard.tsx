"use client";

import { FormEvent, useMemo, useState } from "react";
import { formatDateTime } from "@/lib/dates";
import { dashboardKpis, type ProjectSummary } from "@/lib/dashboard";
import type { Project, PublicUser } from "@/lib/platform-types";

type ProjectCard = Project & { summary: ProjectSummary };

type ProjectFilter = "all" | "paused" | "overdue" | "active" | "low";

const FILTERS: { id: ProjectFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "active", label: "Active" },
  { id: "paused", label: "Paused" },
  { id: "overdue", label: "Overdue" },
  { id: "low", label: "< 50%" },
];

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
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [client, setClient] = useState("");
  const [startDate, setStartDate] = useState("");
  const [filter, setFilter] = useState<ProjectFilter>("all");

  const canCreate = useMemo(() => user?.role === "super_admin", [user]);
  const canManageUsers = useMemo(
    () => user?.role === "super_admin",
    [user]
  );

  const kpis = useMemo(
    () => dashboardKpis(projects.map((p) => p.summary)),
    [projects]
  );

  const filteredProjects = useMemo(() => {
    return projects
      .filter((project) => {
        if (filter === "paused") return project.summary.paused > 0;
        if (filter === "overdue") return project.summary.overdue > 0;
        if (filter === "active") return project.summary.inProgress > 0;
        if (filter === "low") return project.summary.overall < 50;
        return true;
      })
      .slice()
      .sort((a, b) => {
        const aTime = a.summary.lastUpdated
          ? new Date(a.summary.lastUpdated).getTime()
          : 0;
        const bTime = b.summary.lastUpdated
          ? new Date(b.summary.lastUpdated).getTime()
          : 0;
        return bTime - aTime;
      });
  }, [projects, filter]);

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

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setAuthed(false);
    setUser(null);
    setProjects([]);
    setMessage("");
  }

  async function createProject(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    setError("");
    const res = await fetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        client: client || name,
        projectStartDate: startDate || undefined,
      }),
    });
    setBusy(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || "Could not create project");
      return;
    }
    const project = (await res.json()) as Project;
    setShowCreate(false);
    setName("");
    setClient("");
    setStartDate("");
    setMessage(`Project “${project.name}” created`);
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
          <a href="/">← Back to public view</a>
        </form>
      </div>
    );
  }

  return (
    <div className="cmd-shell">
      <aside className="cmd-sidebar" aria-label="Admin navigation">
        <div className="cmd-brand">
          <img
            src="/genesis-logo.png"
            alt="Genesis Engineering Ltd."
            width={140}
            height={42}
          />
          <strong>Workplan</strong>
        </div>
        <nav className="cmd-nav">
          <a className="is-active" href="/admin">
            Overview
          </a>
          <a href="/admin">Projects</a>
          {canManageUsers && <a href="/admin/users">Users & access</a>}
          <a href="/" target="_blank" rel="noreferrer">
            Public view
          </a>
        </nav>
        <div className="cmd-side-foot">
          <p>
            {user?.name || "Admin"}
            <span>{user?.role?.replace("_", " ") || "user"}</span>
          </p>
          <button type="button" className="ghost" onClick={logout}>
            Logout
          </button>
        </div>
      </aside>

      <main className="cmd-main">
        <header className="cmd-head">
          <div>
            <p className="eyebrow">Operations</p>
            <h1>Command center</h1>
          </div>
          <div className="cmd-head-actions">
            {canCreate && (
              <button
                type="button"
                onClick={() => setShowCreate((v) => !v)}
              >
                {showCreate ? "Close" : "New project"}
              </button>
            )}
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

        {showCreate && canCreate && (
          <section className="cmd-create editor-card">
            <h2>Create project</h2>
            <form className="task-form" onSubmit={createProject}>
              <label>
                Project name
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  placeholder="e.g. BRAC HQ Security"
                />
              </label>
              <label>
                Client
                <input
                  value={client}
                  onChange={(e) => setClient(e.target.value)}
                  placeholder="Client name"
                />
              </label>
              <label>
                Start date
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </label>
              <div className="form-actions">
                <button type="submit" disabled={busy}>
                  {busy ? "Creating..." : "Create project"}
                </button>
              </div>
            </form>
          </section>
        )}

        <section className="cmd-panel">
          <div className="cmd-panel-head">
            <h2>
              Projects
              <em>
                {filteredProjects.length}
                {filter !== "all" ? ` / ${projects.length}` : ""}
              </em>
            </h2>
            <div className="cmd-filters" role="tablist" aria-label="Filters">
              {FILTERS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={filter === item.id}
                  className={filter === item.id ? "is-active" : ""}
                  onClick={() => setFilter(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="cmd-table-wrap">
            <table className="cmd-table">
              <thead>
                <tr>
                  <th>Project</th>
                  <th>Client</th>
                  <th>Progress</th>
                  <th>Active</th>
                  <th>Paused</th>
                  <th>Overdue</th>
                  <th>Done</th>
                  <th>Updated</th>
                </tr>
              </thead>
              <tbody>
                {filteredProjects.map((project) => (
                  <tr key={project.id}>
                    <td>
                      <a href={`/admin/projects/${project.id}`}>
                        <strong>{project.name}</strong>
                        {project.legacyWorkplan && (
                          <span className="cmd-tag">Live</span>
                        )}
                      </a>
                    </td>
                    <td>{project.client}</td>
                    <td>
                      <div className="cmd-progress">
                        <div className="cmd-bar" aria-hidden>
                          <span
                            style={{ width: `${project.summary.overall}%` }}
                          />
                        </div>
                        <em>{project.summary.overall}%</em>
                      </div>
                    </td>
                    <td>{project.summary.inProgress}</td>
                    <td>{project.summary.paused}</td>
                    <td>{project.summary.overdue}</td>
                    <td>
                      {project.summary.done}/{project.summary.total}
                    </td>
                    <td>{formatDateTime(project.summary.lastUpdated)}</td>
                  </tr>
                ))}
                {filteredProjects.length === 0 && (
                  <tr>
                    <td colSpan={8} className="empty">
                      No projects in this filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}
