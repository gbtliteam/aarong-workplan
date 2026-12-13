"use client";

import { FormEvent, useMemo, useState } from "react";
import { formatDateTime } from "@/lib/dates";
import { dashboardKpis, type ProjectSummary } from "@/lib/dashboard";
import type { Project, PublicUser } from "@/lib/platform-types";

type ProjectCard = Project & { summary: ProjectSummary };

type ProjectFilter = "all" | "paused" | "overdue" | "active" | "low";

const FILTERS: { id: ProjectFilter; label: string }[] = [
  { id: "all", label: "All projects" },
  { id: "active", label: "In progress" },
  { id: "paused", label: "Has paused" },
  { id: "overdue", label: "Has overdue" },
  { id: "low", label: "Below 50%" },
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

  const recentUpdates = useMemo(() => {
    return projects
      .filter((p) => p.summary.lastUpdated)
      .slice()
      .sort((a, b) => {
        const aTime = new Date(a.summary.lastUpdated || 0).getTime();
        const bTime = new Date(b.summary.lastUpdated || 0).getTime();
        return bTime - aTime;
      })
      .slice(0, 5);
  }, [projects]);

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
    <div className="admin-shell admin-dashboard">
      <header className="admin-header">
        <div>
          <p className="eyebrow">Admin dashboard</p>
          <h1>Operations overview</h1>
          <p className="hint">
            Signed in as {user?.name || "Admin"}
            {user?.role ? ` · ${user.role.replace("_", " ")}` : ""}
          </p>
        </div>
        <div className="admin-actions">
          <a href="/" target="_blank" rel="noreferrer">
            Public Aarong view
          </a>
          {canManageUsers && <a href="/admin/users">Users & access</a>}
          {canCreate && (
            <button type="button" onClick={() => setShowCreate((v) => !v)}>
              {showCreate ? "Close" : "New project"}
            </button>
          )}
          <button type="button" className="ghost" onClick={logout}>
            Logout
          </button>
        </div>
      </header>

      {(message || error) && (
        <p className={error ? "error banner" : "ok banner"}>
          {error || message}
        </p>
      )}

      <section className="kpi-grid" aria-label="Dashboard KPIs">
        <article className="kpi-card">
          <span>Projects</span>
          <strong>{kpis.projects}</strong>
        </article>
        <article className="kpi-card accent">
          <span>Overall progress</span>
          <strong>{kpis.overall}%</strong>
          <div className="kpi-bar" aria-hidden>
            <span style={{ width: `${kpis.overall}%` }} />
          </div>
        </article>
        <article className="kpi-card">
          <span>In progress</span>
          <strong>{kpis.inProgress}</strong>
          <em>{kpis.running} running tasks</em>
        </article>
        <article className="kpi-card warn">
          <span>Paused</span>
          <strong>{kpis.paused}</strong>
        </article>
        <article className="kpi-card danger">
          <span>Overdue</span>
          <strong>{kpis.overdue}</strong>
        </article>
        <article className="kpi-card ok">
          <span>Completed</span>
          <strong>
            {kpis.done}/{kpis.tasks}
          </strong>
        </article>
      </section>

      <div className="dashboard-split">
        <section className="editor-card recent-card">
          <h2>Recent updates</h2>
          {recentUpdates.length === 0 ? (
            <p className="empty">No recent activity yet.</p>
          ) : (
            <ul className="recent-list">
              {recentUpdates.map((project) => (
                <li key={project.id}>
                  <a href={`/admin/projects/${project.id}`}>
                    <strong>{project.name}</strong>
                    <span>
                      {project.summary.overall}% ·{" "}
                      {formatDateTime(project.summary.lastUpdated)}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </section>

        {showCreate && canCreate && (
          <section className="editor-card">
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
      </div>

      <section className="editor-card projects-panel">
        <div className="admin-task-list-head">
          <h2>
            Projects ({filteredProjects.length}
            {filter !== "all" ? ` / ${projects.length}` : ""})
          </h2>
          <div
            className="filter-bar admin-filter-bar"
            role="tablist"
            aria-label="Project filters"
          >
            {FILTERS.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={filter === item.id}
                className={`filter-btn${filter === item.id ? " is-active" : ""}`}
                onClick={() => setFilter(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <section className="project-grid">
          {filteredProjects.map((project) => (
            <a
              key={project.id}
              className="project-card"
              href={`/admin/projects/${project.id}`}
            >
              <div className="project-card-top">
                <p className="eyebrow">
                  {project.legacyWorkplan ? "Live public project" : "Project"}
                </p>
                <strong>{project.name}</strong>
                <span>{project.client}</span>
              </div>
              <div className="project-progress">
                <div className="project-progress-bar" aria-hidden>
                  <span style={{ width: `${project.summary.overall}%` }} />
                </div>
                <em>{project.summary.overall}%</em>
              </div>
              <div className="project-card-stats">
                <div>
                  <em>{project.summary.inProgress}</em>
                  <span>Active</span>
                </div>
                <div>
                  <em>{project.summary.paused}</em>
                  <span>Paused</span>
                </div>
                <div>
                  <em>{project.summary.overdue}</em>
                  <span>Overdue</span>
                </div>
                <div>
                  <em>
                    {project.summary.done}/{project.summary.total}
                  </em>
                  <span>Done</span>
                </div>
              </div>
              <p className="project-updated">
                Updated {formatDateTime(project.summary.lastUpdated)}
              </p>
            </a>
          ))}
          {filteredProjects.length === 0 && (
            <p className="empty">No projects in this filter.</p>
          )}
        </section>
      </section>
    </div>
  );
}
