"use client";

import { FormEvent, useMemo, useState } from "react";
import type { Project } from "@/lib/platform-types";
import type { PublicUser } from "@/lib/platform-types";

type ProjectCard = Project & {
  summary: {
    total: number;
    done: number;
    paused: number;
    overall: number;
    running: number;
  };
};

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

  const canCreate = useMemo(
    () =>
      user?.role === "super_admin" || user?.role === "project_admin",
    [user]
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
    <div className="admin-shell">
      <header className="admin-header">
        <div>
          <p className="eyebrow">Admin dashboard</p>
          <h1>Projects</h1>
          <p className="hint">
            Signed in as {user?.name || "Admin"}
            {user?.role ? ` · ${user.role.replace("_", " ")}` : ""}
          </p>
        </div>
        <div className="admin-actions">
          <a href="/" target="_blank" rel="noreferrer">
            Public Aarong view
          </a>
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

      <section className="project-grid">
        {projects.map((project) => (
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
            <div className="project-card-stats">
              <div>
                <em>{project.summary.overall}%</em>
                <span>Overall</span>
              </div>
              <div>
                <em>{project.summary.running}</em>
                <span>Running</span>
              </div>
              <div>
                <em>{project.summary.paused}</em>
                <span>Paused</span>
              </div>
              <div>
                <em>
                  {project.summary.done}/{project.summary.total}
                </em>
                <span>Done</span>
              </div>
            </div>
          </a>
        ))}
        {projects.length === 0 && (
          <p className="empty">No projects yet. Create one to start.</p>
        )}
      </section>
    </div>
  );
}
