"use client";

import { FormEvent, useMemo, useState } from "react";
import { CommandShell } from "@/components/CommandShell";
import { formatDateTime } from "@/lib/dates";
import type { ProjectSummary } from "@/lib/dashboard";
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

export function ProjectsPage({
  initialUser,
  initialProjects,
}: {
  initialUser: PublicUser;
  initialProjects: ProjectCard[];
}) {
  const [projects, setProjects] = useState(initialProjects);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [client, setClient] = useState("");
  const [slug, setSlug] = useState("");
  const [startDate, setStartDate] = useState("");
  const [filter, setFilter] = useState<ProjectFilter>("all");
  const [search, setSearch] = useState("");

  const canCreate = initialUser.role === "super_admin";
  const canManageUsers = initialUser.role === "super_admin";

  const filteredProjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects
      .filter((project) => {
        if (filter === "paused" && project.summary.paused <= 0) return false;
        if (filter === "overdue" && project.summary.overdue <= 0) return false;
        if (filter === "active" && project.summary.inProgress <= 0) return false;
        if (filter === "low" && project.summary.overall >= 50) return false;
        if (!q) return true;
        const hay = [
          project.name,
          project.client,
          project.slug,
          project.submittedBy,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return hay.includes(q);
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
  }, [projects, filter, search]);

  const hasQuery = filter !== "all" || search.trim().length > 0;

  async function refreshProjects() {
    const res = await fetch("/api/projects", { cache: "no-store" });
    if (!res.ok) return;
    const data = (await res.json()) as { projects: ProjectCard[] };
    setProjects(data.projects || []);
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
        slug: slug || undefined,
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
    setSlug("");
    setStartDate("");
    setMessage(`Project “${project.name}” created — public /${project.slug}`);
    await refreshProjects();
  }

  return (
    <CommandShell
      user={initialUser}
      canManageUsers={canManageUsers}
      activeNav="projects"
    >
      <header className="cmd-head">
        <div>
          <p className="eyebrow">Workspace</p>
          <h1>Projects</h1>
          <p className="hint">Open a project to manage its workplan.</p>
        </div>
        <div className="cmd-head-actions">
          {canCreate && (
            <button type="button" onClick={() => setShowCreate((v) => !v)}>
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
              Public URL slug
              <input
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="auto from name (e.g. brac-hq)"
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
            All projects
            <em>
              {filteredProjects.length}
              {hasQuery ? ` / ${projects.length}` : ""}
            </em>
          </h2>
        </div>

        <div className="cmd-search-bar">
          <label className="cmd-search">
            <span className="sr-only">Search projects</span>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, client, or slug…"
              autoComplete="off"
            />
          </label>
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
          {hasQuery && (
            <button
              type="button"
              className="cmd-clear-filters"
              onClick={() => {
                setSearch("");
                setFilter("all");
              }}
            >
              Clear
            </button>
          )}
        </div>

        <div className="cmd-table-wrap">
          <table className="cmd-table">
            <thead>
              <tr>
                <th>Project</th>
                <th>View</th>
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
                  <td>
                    {project.slug ? (
                      <a
                        className="cmd-view-link"
                        href={`/${project.slug}`}
                        target="_blank"
                        rel="noreferrer"
                        title={`Open /${project.slug}`}
                      >
                        View
                      </a>
                    ) : (
                      "—"
                    )}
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
                  <td colSpan={9} className="empty">
                    {hasQuery
                      ? "No projects match this search or filter."
                      : "No projects yet."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </CommandShell>
  );
}
