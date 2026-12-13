"use client";

import { FormEvent, useMemo, useState } from "react";
import { formatDateTime } from "@/lib/dates";
import { dashboardKpis, type ProjectSummary } from "@/lib/dashboard";
import type { Project, PublicUser } from "@/lib/platform-types";

type ProjectCard = Project & { summary: ProjectSummary };

type ProjectFilter = "all" | "paused" | "overdue" | "active" | "low";

const FILTERS: { id: ProjectFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "active", label: "In progress" },
  { id: "paused", label: "Paused" },
  { id: "overdue", label: "Overdue" },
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

  const attentionItems = useMemo(() => {
    const items: {
      id: string;
      href: string;
      title: string;
      meta: string;
      tone: "paused" | "overdue" | "low";
    }[] = [];

    for (const project of projects) {
      if (project.summary.paused > 0) {
        items.push({
          id: `${project.id}-paused`,
          href: `/admin/projects/${project.id}`,
          title: `${project.summary.paused} paused task${project.summary.paused > 1 ? "s" : ""}`,
          meta: project.name,
          tone: "paused",
        });
      }
      if (project.summary.overdue > 0) {
        items.push({
          id: `${project.id}-overdue`,
          href: `/admin/projects/${project.id}`,
          title: `${project.summary.overdue} overdue task${project.summary.overdue > 1 ? "s" : ""}`,
          meta: project.name,
          tone: "overdue",
        });
      }
      if (
        project.summary.total > 0 &&
        project.summary.overall < 50 &&
        project.summary.running > 0
      ) {
        items.push({
          id: `${project.id}-low`,
          href: `/admin/projects/${project.id}`,
          title: `Progress below 50% (${project.summary.overall}%)`,
          meta: project.name,
          tone: "low",
        });
      }
    }

    return items.slice(0, 6);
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
    <div className="ops-board">
      <header className="ops-board-head">
        <div>
          <p className="eyebrow">Genesis Engineering</p>
          <div className="ops-title-row">
            <h1>Site operations board</h1>
            {kpis.paused > 0 && (
              <span className="ops-live-badge">
                {kpis.paused} paused
              </span>
            )}
          </div>
          <p className="hint">
            Signed in as {user?.name || "Admin"}
            {user?.role ? ` · ${user.role.replace("_", " ")}` : ""}
          </p>
        </div>
        <div className="ops-actions">
          <a className="ops-link" href="/" target="_blank" rel="noreferrer">
            Public view
          </a>
          {canManageUsers && (
            <a className="ops-link" href="/admin/users">
              Users & access
            </a>
          )}
          {canCreate && (
            <button
              type="button"
              className="ops-primary"
              onClick={() => setShowCreate((v) => !v)}
            >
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

      <section className="ops-chip-strip" aria-label="Site KPIs">
        <article className="ops-chip">
          <em>Projects</em>
          <strong>{kpis.projects}</strong>
        </article>
        <article className="ops-chip">
          <em>Overall</em>
          <strong>{kpis.overall}%</strong>
        </article>
        <article className="ops-chip">
          <em>Active</em>
          <strong>{kpis.inProgress}</strong>
        </article>
        <article className="ops-chip warn">
          <em>Paused</em>
          <strong>{kpis.paused}</strong>
        </article>
        <article className="ops-chip danger">
          <em>Overdue</em>
          <strong>{kpis.overdue}</strong>
        </article>
        <article className="ops-chip ok">
          <em>Done</em>
          <strong>
            {kpis.done}/{kpis.tasks}
          </strong>
        </article>
      </section>

      <div className="ops-board-split">
        <section className="ops-tile">
          <div className="ops-tile-head">
            <h2>Projects</h2>
            <div className="ops-filters" role="tablist" aria-label="Filters">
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

          <ul className="ops-project-list">
            {filteredProjects.map((project) => (
              <li key={project.id}>
                <a href={`/admin/projects/${project.id}`}>
                  <div>
                    <strong>{project.name}</strong>
                    <span>
                      {project.client}
                      {project.legacyWorkplan ? " · Live public" : ""}
                    </span>
                  </div>
                  <div className="ops-project-right">
                    <div className="ops-mini-bar" aria-hidden>
                      <span style={{ width: `${project.summary.overall}%` }} />
                    </div>
                    <em>{project.summary.overall}%</em>
                  </div>
                </a>
                <div className="ops-project-meta">
                  <span>Active {project.summary.inProgress}</span>
                  <span>Paused {project.summary.paused}</span>
                  <span>Overdue {project.summary.overdue}</span>
                  <span>
                    Done {project.summary.done}/{project.summary.total}
                  </span>
                  <span>Updated {formatDateTime(project.summary.lastUpdated)}</span>
                </div>
              </li>
            ))}
            {filteredProjects.length === 0 && (
              <li className="ops-empty">No projects in this filter.</li>
            )}
          </ul>
        </section>

        <section className="ops-tile ops-attention">
          <div className="ops-tile-head">
            <h2>Needs attention</h2>
          </div>
          {attentionItems.length === 0 ? (
            <p className="ops-empty">All clear — no paused or overdue alerts.</p>
          ) : (
            <ul className="ops-alert-list">
              {attentionItems.map((item) => (
                <li key={item.id} data-tone={item.tone}>
                  <a href={item.href}>
                    <strong>{item.title}</strong>
                    <span>{item.meta}</span>
                  </a>
                </li>
              ))}
            </ul>
          )}

          {showCreate && canCreate && (
            <form className="ops-create" onSubmit={createProject}>
              <h3>Create project</h3>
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
              <button type="submit" disabled={busy}>
                {busy ? "Creating..." : "Create project"}
              </button>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}
