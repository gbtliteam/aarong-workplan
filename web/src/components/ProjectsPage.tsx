"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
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

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editClient, setEditClient] = useState("");
  const [editSlug, setEditSlug] = useState("");
  const [editSubmittedBy, setEditSubmittedBy] = useState("");
  const [editStartDate, setEditStartDate] = useState("");
  const [editTempStop, setEditTempStop] = useState(false);
  const [editTempStopReason, setEditTempStopReason] = useState("");

  const [stoppingId, setStoppingId] = useState<string | null>(null);
  const [stopReason, setStopReason] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState("");

  const canCreate =
    initialUser.role === "super_admin" ||
    initialUser.role === "project_admin";
  const canEdit = canCreate;
  const canDelete = initialUser.role === "super_admin";
  const canManageUsers = initialUser.role === "super_admin";

  const editingProject = useMemo(
    () => projects.find((p) => p.id === editingId) || null,
    [projects, editingId]
  );

  const stoppingProject = useMemo(
    () => projects.find((p) => p.id === stoppingId) || null,
    [projects, stoppingId]
  );

  const deletingProject = useMemo(
    () => projects.find((p) => p.id === deletingId) || null,
    [projects, deletingId]
  );

  useEffect(() => {
    if (!editingProject && !stoppingProject && !deletingProject) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        cancelEdit();
        cancelStop();
        cancelDelete();
      }
    }
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [editingProject, stoppingProject, deletingProject]);

  function startStop(project: ProjectCard) {
    setStoppingId(project.id);
    setStopReason(project.tempStopReason || "");
    setError("");
    setMessage("");
  }

  function cancelStop() {
    setStoppingId(null);
    setStopReason("");
  }

  function startDelete(project: ProjectCard) {
    setDeletingId(project.id);
    setDeleteConfirm("");
    setError("");
    setMessage("");
  }

  function cancelDelete() {
    setDeletingId(null);
    setDeleteConfirm("");
  }

  function startEdit(project: ProjectCard) {
    setEditingId(project.id);
    setEditName(project.name);
    setEditClient(project.client);
    setEditSlug(project.slug || "");
    setEditSubmittedBy(project.submittedBy || "");
    setEditStartDate(project.projectStartDate || "");
    setEditTempStop(Boolean(project.tempStop));
    setEditTempStopReason(project.tempStopReason || "");
    setError("");
    setMessage("");
  }

  function cancelEdit() {
    setEditingId(null);
  }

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

  async function saveEdit(e: FormEvent) {
    e.preventDefault();
    if (!editingProject || !editName.trim()) return;
    setBusy(true);
    setError("");
    setMessage("");
    const res = await fetch(`/api/projects/${editingProject.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: editName.trim(),
        client: editClient.trim() || editName.trim(),
        slug: editSlug.trim() || undefined,
        submittedBy: editSubmittedBy.trim() || undefined,
        projectStartDate: editStartDate || undefined,
        tempStop: editTempStop,
        tempStopReason: editTempStop ? editTempStopReason.trim() : "",
      }),
    });
    setBusy(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || "Could not update project");
      return;
    }
    const project = (await res.json()) as Project;
    setMessage(`Updated “${project.name}” — public /${project.slug}`);
    cancelEdit();
    await refreshProjects();
  }

  async function saveStop(e: FormEvent) {
    e.preventDefault();
    if (!stoppingProject) return;
    setBusy(true);
    setError("");
    setMessage("");
    const res = await fetch(`/api/projects/${stoppingProject.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tempStop: true,
        tempStopReason: stopReason.trim(),
      }),
    });
    setBusy(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || "Could not stop project");
      return;
    }
    setMessage(`“${stoppingProject.name}” marked as Temporary Stop`);
    cancelStop();
    await refreshProjects();
  }

  async function resumeProject() {
    if (!stoppingProject) return;
    setBusy(true);
    setError("");
    setMessage("");
    const res = await fetch(`/api/projects/${stoppingProject.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tempStop: false,
        tempStopReason: "",
      }),
    });
    setBusy(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || "Could not resume project");
      return;
    }
    setMessage(`“${stoppingProject.name}” resumed`);
    cancelStop();
    await refreshProjects();
  }

  async function confirmDelete(e: FormEvent) {
    e.preventDefault();
    if (!deletingProject) return;
    if (deleteConfirm.trim() !== deletingProject.name) {
      setError("Type the project name to confirm delete");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    const res = await fetch(`/api/projects/${deletingProject.id}`, {
      method: "DELETE",
    });
    setBusy(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || "Could not delete project");
      return;
    }
    setMessage(`Deleted “${deletingProject.name}”`);
    cancelDelete();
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
                {canEdit && <th />}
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
                      {project.tempStop && (
                        <span className="cmd-tag warn">Temporary Stop</span>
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
                  {canEdit && (
                    <td className="row-actions">
                      <button
                        type="button"
                        className="ghost"
                        onClick={() => startEdit(project)}
                        disabled={busy}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className={project.tempStop ? "danger" : "ghost"}
                        onClick={() => startStop(project)}
                        disabled={busy}
                      >
                        {project.tempStop ? "Stopped" : "Stop"}
                      </button>
                      {canDelete && (
                        <button
                          type="button"
                          className="danger"
                          onClick={() => startDelete(project)}
                          disabled={busy}
                        >
                          Delete
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
              {filteredProjects.length === 0 && (
                <tr>
                  <td colSpan={canEdit ? 10 : 9} className="empty">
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

      {editingProject &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="modal-backdrop"
            onClick={cancelEdit}
            role="presentation"
          >
            <div
              className="modal-card user-edit-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="edit-project-title"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="modal-head">
                <div>
                  <p className="eyebrow">Projects</p>
                  <h3 id="edit-project-title">Edit project</h3>
                  <p className="modal-sub">/{editingProject.slug}</p>
                </div>
                <button
                  type="button"
                  className="ghost"
                  onClick={cancelEdit}
                  disabled={busy}
                >
                  Close
                </button>
              </div>

              {error && <p className="error banner">{error}</p>}

              <form className="task-form" onSubmit={saveEdit}>
                <label>
                  Project name
                  <input
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    required
                    autoFocus
                  />
                </label>
                <label>
                  Client
                  <input
                    value={editClient}
                    onChange={(e) => setEditClient(e.target.value)}
                  />
                </label>
                <label>
                  Public URL slug
                  <input
                    value={editSlug}
                    onChange={(e) => setEditSlug(e.target.value)}
                    required
                  />
                </label>
                <label>
                  Submitted by
                  <input
                    value={editSubmittedBy}
                    onChange={(e) => setEditSubmittedBy(e.target.value)}
                  />
                </label>
                <label>
                  Start date
                  <input
                    type="date"
                    value={editStartDate}
                    onChange={(e) => setEditStartDate(e.target.value)}
                  />
                </label>
                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={editTempStop}
                    onChange={(e) => setEditTempStop(e.target.checked)}
                  />
                  <span>Temporary Stop (show highlighted notice in view header)</span>
                </label>
                {editTempStop && (
                  <label>
                    Why stopped (details)
                    <textarea
                      rows={3}
                      value={editTempStopReason}
                      onChange={(e) => setEditTempStopReason(e.target.value)}
                      placeholder="Write the reason why this project is temporarily stopped..."
                    />
                  </label>
                )}
                <div className="form-actions">
                  <button type="submit" disabled={busy}>
                    {busy ? "Saving..." : "Save changes"}
                  </button>
                  <button
                    type="button"
                    className="ghost"
                    onClick={cancelEdit}
                    disabled={busy}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {stoppingProject &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="modal-backdrop"
            onClick={cancelStop}
            role="presentation"
          >
            <div
              className="modal-card user-edit-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="stop-project-title"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="modal-head">
                <div>
                  <p className="eyebrow">Full project status</p>
                  <h3 id="stop-project-title">Temporary Stop</h3>
                  <p className="modal-sub">{stoppingProject.name}</p>
                </div>
                <button
                  type="button"
                  className="ghost"
                  onClick={cancelStop}
                  disabled={busy}
                >
                  Close
                </button>
              </div>

              {error && <p className="error banner">{error}</p>}

              <form className="task-form" onSubmit={saveStop}>
                <label>
                  Why stopped (details)
                  <textarea
                    rows={4}
                    value={stopReason}
                    onChange={(e) => setStopReason(e.target.value)}
                    placeholder="Write why this project is temporarily stopped..."
                    required
                    autoFocus
                  />
                </label>
                <div className="form-actions">
                  <button type="submit" disabled={busy}>
                    {busy
                      ? "Saving..."
                      : stoppingProject.tempStop
                        ? "Update reason"
                        : "Stop project"}
                  </button>
                  {stoppingProject.tempStop && (
                    <button
                      type="button"
                      className="ghost"
                      onClick={resumeProject}
                      disabled={busy}
                    >
                      Resume project
                    </button>
                  )}
                  <button
                    type="button"
                    className="ghost"
                    onClick={cancelStop}
                    disabled={busy}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {deletingProject &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="modal-backdrop"
            onClick={cancelDelete}
            role="presentation"
          >
            <div
              className="modal-card user-edit-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="delete-project-title"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="modal-head">
                <div>
                  <p className="eyebrow">Super admin</p>
                  <h3 id="delete-project-title">Delete project</h3>
                  <p className="modal-sub">{deletingProject.name}</p>
                </div>
                <button
                  type="button"
                  className="ghost"
                  onClick={cancelDelete}
                  disabled={busy}
                >
                  Close
                </button>
              </div>

              {error && <p className="error banner">{error}</p>}

              <form className="task-form" onSubmit={confirmDelete}>
                <p className="hint">
                  This removes the project from the list and unpublishes{" "}
                  <strong>/{deletingProject.slug}</strong>. Type the project
                  name to confirm.
                </p>
                <label>
                  Project name
                  <input
                    value={deleteConfirm}
                    onChange={(e) => setDeleteConfirm(e.target.value)}
                    placeholder={deletingProject.name}
                    autoFocus
                    required
                  />
                </label>
                <div className="form-actions">
                  <button type="submit" className="danger" disabled={busy}>
                    {busy ? "Deleting..." : "Delete project"}
                  </button>
                  <button
                    type="button"
                    className="ghost"
                    onClick={cancelDelete}
                    disabled={busy}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </CommandShell>
  );
}
