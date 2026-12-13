"use client";

import { FormEvent, useMemo, useState } from "react";
import { CommandShell } from "@/components/CommandShell";
import { calcDays, formatDateTime, nowISO } from "@/lib/dates";
import { calcWorkPercent } from "@/lib/task";
import type { PublicUser } from "@/lib/platform-types";
import type { Task, WorkItem, Workplan } from "@/lib/types";

type FormState = {
  phase: string;
  subPhase: string;
  location: string;
  description: string;
  manpower: string;
  engineer: string;
  start: string;
  end: string;
  days: string;
  paused: boolean;
  pauseReason: string;
  resumeAt: string;
  workDone: WorkItem[];
  workRemaining: WorkItem[];
};

const emptyForm = (workplan: Workplan): FormState => ({
  phase: workplan.phases[0] || "Detection System Work",
  subPhase: "1st Fix Finishing Work",
  location: "",
  description: "",
  manpower: "3",
  engineer: "",
  start: workplan.projectStartDate || "",
  end: workplan.projectStartDate || "",
  days: "1",
  paused: false,
  pauseReason: "",
  resumeAt: "",
  workDone: [],
  workRemaining: [],
});

function taskToForm(task: Task): FormState {
  return {
    phase: task.phase,
    subPhase: task.subPhase,
    location: task.location,
    description: task.description,
    manpower: String(task.manpower),
    engineer: task.engineer,
    start: task.start,
    end: task.end,
    days: String(task.days),
    paused: Boolean(task.paused),
    pauseReason: task.pauseReason || "",
    resumeAt: task.resumeAt || "",
    workDone: [...(task.workDone || [])],
    workRemaining: [...(task.workRemaining || [])],
  };
}

export function AdminPanel({
  initialWorkplan,
  initiallyAuthed,
  projectId,
  projectName,
  projectSlug,
  editorOnly = false,
  readOnly = false,
  currentUser = null,
}: {
  initialWorkplan: Workplan;
  initiallyAuthed: boolean;
  projectId: string;
  projectName?: string;
  projectSlug?: string;
  editorOnly?: boolean;
  readOnly?: boolean;
  currentUser?: PublicUser | null;
}) {
  const [authed, setAuthed] = useState(initiallyAuthed || editorOnly);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [workplan, setWorkplan] = useState(initialWorkplan);
  const workplanUrl = `/api/projects/${projectId}/workplan`;
  const tasksUrl = `/api/projects/${projectId}/tasks`;
  const [form, setForm] = useState<FormState>(() => emptyForm(initialWorkplan));
  const [editingId, setEditingId] = useState<number | null>(null);
  const [newRemaining, setNewRemaining] = useState("");
  const [editingRemainingIndex, setEditingRemainingIndex] = useState<
    number | null
  >(null);
  const [editingRemainingText, setEditingRemainingText] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [taskFilter, setTaskFilter] = useState<"all" | "running" | "completed">(
    "all"
  );

  const subPhases = useMemo(() => {
    const set = new Set(
      workplan.tasks.map((t) => t.subPhase).filter(Boolean) as string[]
    );
    [
      "1st Fix Finishing Work",
      "2nd Fix Finishing Work",
      "3rd Fix Finishing Work",
    ].forEach((s) => set.add(s));
    return Array.from(set);
  }, [workplan.tasks]);

  const listedTasks = useMemo(() => {
    const tasks = workplan.tasks.slice();
    if (taskFilter === "completed") {
      return tasks.filter((task) => task.percentDone >= 100);
    }
    if (taskFilter === "running") {
      return tasks.filter((task) => task.percentDone < 100);
    }
    // All: incomplete first, completed last
    return tasks.sort((a, b) => {
      const aDone = a.percentDone >= 100 ? 1 : 0;
      const bDone = b.percentDone >= 100 ? 1 : 0;
      if (aDone !== bDone) return aDone - bDone;
      return a.id - b.id;
    });
  }, [workplan.tasks, taskFilter]);

  const completedCount = workplan.tasks.filter(
    (task) => task.percentDone >= 100
  ).length;
  const runningCount = workplan.tasks.length - completedCount;

  const livePercent = calcWorkPercent(
    form.workDone.length,
    form.workRemaining.length
  );
  const totalWork = form.workDone.length + form.workRemaining.length;

  async function refresh() {
    const res = await fetch(workplanUrl, { cache: "no-store" });
    if (!res.ok) return;
    const data = (await res.json()) as Workplan;
    setWorkplan(data);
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
    setAuthed(true);
    setPassword("");
    setMessage("Logged in");
    await refresh();
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    if (editorOnly) {
      window.location.href = "/admin";
      return;
    }
    setAuthed(false);
    setEditingId(null);
    setForm(emptyForm(workplan));
    setNewRemaining("");
    setMessage("Logged out");
  }

  function onDateChange(next: Partial<FormState>) {
    const start = next.start ?? form.start;
    const end = next.end ?? form.end;
    setForm((prev) => ({
      ...prev,
      ...next,
      days: String(calcDays(start, end) || Number(prev.days) || 0),
    }));
  }

  function addRemainingItem() {
    const text = newRemaining.trim();
    if (!text) return;
    setForm((prev) => ({
      ...prev,
      workRemaining: [...prev.workRemaining, { text, at: nowISO() }],
    }));
    setNewRemaining("");
  }

  function completeItem(index: number) {
    setForm((prev) => {
      const item = prev.workRemaining[index];
      if (!item) return prev;
      const workRemaining = prev.workRemaining.filter((_, i) => i !== index);
      const workDone = [...prev.workDone, { ...item, at: nowISO() }];
      return { ...prev, workDone, workRemaining };
    });
  }

  function reopenItem(index: number) {
    setForm((prev) => {
      const item = prev.workDone[index];
      if (!item) return prev;
      const workDone = prev.workDone.filter((_, i) => i !== index);
      const workRemaining = [...prev.workRemaining, { ...item, at: nowISO() }];
      return { ...prev, workDone, workRemaining };
    });
  }

  function removeRemaining(index: number) {
    setForm((prev) => ({
      ...prev,
      workRemaining: prev.workRemaining.filter((_, i) => i !== index),
    }));
    if (editingRemainingIndex === index) {
      setEditingRemainingIndex(null);
      setEditingRemainingText("");
    }
  }

  function startEditRemaining(index: number) {
    const item = form.workRemaining[index];
    if (!item) return;
    setEditingRemainingIndex(index);
    setEditingRemainingText(item.text);
  }

  function cancelEditRemaining() {
    setEditingRemainingIndex(null);
    setEditingRemainingText("");
  }

  function saveEditRemaining() {
    if (editingRemainingIndex == null) return;
    const text = editingRemainingText.trim();
    if (!text) return;
    setForm((prev) => ({
      ...prev,
      workRemaining: prev.workRemaining.map((item, i) =>
        i === editingRemainingIndex
          ? { ...item, text, at: nowISO() }
          : item
      ),
    }));
    setEditingRemainingIndex(null);
    setEditingRemainingText("");
  }

  function removeDone(index: number) {
    setForm((prev) => ({
      ...prev,
      workDone: prev.workDone.filter((_, i) => i !== index),
    }));
  }

  async function saveTask(e: FormEvent) {
    e.preventDefault();
    if (readOnly) return;
    setBusy(true);
    setError("");
    setMessage("");

    const payload = {
      phase: form.phase,
      subPhase: form.subPhase,
      location: form.location,
      description: form.description,
      manpower: Number(form.manpower) || 0,
      engineer: form.engineer,
      start: form.start,
      end: form.end,
      days: Number(form.days) || calcDays(form.start, form.end),
      percentDone: livePercent,
      paused: form.paused,
      pauseReason: form.pauseReason,
      resumeAt: form.resumeAt,
      workDone: form.workDone,
      workRemaining: form.workRemaining,
    };

    const res = await fetch(
      editingId == null ? tasksUrl : `${tasksUrl}/${editingId}`,
      {
        method: editingId == null ? "POST" : "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );

    setBusy(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || "Save failed");
      return;
    }

    setMessage(editingId == null ? "Task added" : "Task updated");
    setEditingId(null);
    setForm(emptyForm(workplan));
    setNewRemaining("");
    setEditingRemainingIndex(null);
    setEditingRemainingText("");
    await refresh();
  }

  async function removeTask(id: number) {
    if (readOnly) return;
    if (!confirm(`Delete task #${id}?`)) return;
    setBusy(true);
    setError("");
    const res = await fetch(`${tasksUrl}/${id}`, { method: "DELETE" });
    setBusy(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || "Delete failed");
      return;
    }
    if (editingId === id) {
      setEditingId(null);
      setForm(emptyForm(workplan));
      setNewRemaining("");
      setEditingRemainingIndex(null);
      setEditingRemainingText("");
    }
    setMessage("Task deleted");
    await refresh();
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
          <p className="hint">Use your email + password, or password only.</p>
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

  const body = (
    <>
      <header className="cmd-head">
        <div>
          <p className="eyebrow">Project workplan</p>
          <h1>{projectName || "Workplan editor"}</h1>
          {readOnly && (
            <p className="hint">View only — you do not have edit access.</p>
          )}
        </div>
        <div className="cmd-head-actions">
          {projectSlug && (
            <a
              className="cmd-text-link"
              href={`/${projectSlug}`}
              target="_blank"
              rel="noreferrer"
            >
              Open public view
            </a>
          )}
        </div>
      </header>

      {(message || error) && (
        <p className={error ? "error banner" : "ok banner"}>
          {error || message}
        </p>
      )}

      {!readOnly && (
      <section className="editor-card">
        <h2>{editingId == null ? "Add task" : `Edit task #${editingId}`}</h2>
        <form className="task-form" onSubmit={saveTask}>
          <label>
            Phase
            <input
              value={form.phase}
              onChange={(e) => setForm({ ...form, phase: e.target.value })}
              required
            />
          </label>
          <label>
            Sub phase
            <input
              list="subphases"
              value={form.subPhase}
              onChange={(e) => setForm({ ...form, subPhase: e.target.value })}
            />
            <datalist id="subphases">
              {subPhases.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </label>
          <label>
            Work Location
            <input
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              required
            />
          </label>
          <label>
            Description
            <input
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
              required
            />
          </label>
          <label>
            Manpower
            <input
              type="number"
              min={0}
              value={form.manpower}
              onChange={(e) => setForm({ ...form, manpower: e.target.value })}
            />
          </label>
          <label>
            Engineer
            <input
              value={form.engineer}
              onChange={(e) => setForm({ ...form, engineer: e.target.value })}
            />
          </label>
          <label>
            Start
            <input
              type="date"
              value={form.start}
              onChange={(e) => onDateChange({ start: e.target.value })}
              required
            />
          </label>
          <label>
            End
            <input
              type="date"
              value={form.end}
              onChange={(e) => onDateChange({ end: e.target.value })}
              required
            />
          </label>
          <label>
            Days
            <input
              type="number"
              min={0}
              value={form.days}
              onChange={(e) => setForm({ ...form, days: e.target.value })}
            />
          </label>

          <div className="full-width pause-panel">
            <div className="pause-panel-head">
              <div>
                <p className="eyebrow">Temporary stop</p>
                <strong>
                  {form.paused ? "Task is paused" : "Task is active"}
                </strong>
                <p className="hint">
                  Pause hides In Progress. Public view shows Paused with reason
                  and resume date on hover.
                </p>
              </div>
              <button
                type="button"
                className={form.paused ? "ghost" : "danger"}
                onClick={() =>
                  setForm((prev) => ({
                    ...prev,
                    paused: !prev.paused,
                    pauseReason: !prev.paused ? prev.pauseReason : "",
                    resumeAt: !prev.paused ? prev.resumeAt : "",
                  }))
                }
              >
                {form.paused ? "Resume" : "Pause"}
              </button>
            </div>
            {form.paused && (
              <div className="pause-fields">
                <label>
                  Why paused
                  <input
                    value={form.pauseReason}
                    onChange={(e) =>
                      setForm({ ...form, pauseReason: e.target.value })
                    }
                    placeholder="e.g. Material delay / client hold"
                    required={form.paused}
                  />
                </label>
                <label>
                  Resume from
                  <input
                    type="date"
                    value={form.resumeAt}
                    onChange={(e) =>
                      setForm({ ...form, resumeAt: e.target.value })
                    }
                    required={form.paused}
                  />
                </label>
              </div>
            )}
          </div>

          <div className="full-width todo-dashboard">
            <div className="todo-progress-head">
              <div>
                <p className="eyebrow">Work progress</p>
                <strong className="todo-percent">{livePercent}% Completed</strong>
                <p className="hint">
                  {form.workDone.length} completed / {totalWork || 0} total
                  work items
                </p>
              </div>
              <div className="todo-progress-bar" aria-hidden>
                <span style={{ width: `${livePercent}%` }} />
              </div>
            </div>

            <div className="todo-board">
              <section className="todo-column remaining">
                <div className="todo-column-head">
                  <h3>Remaining Work</h3>
                  <em>{form.workRemaining.length}</em>
                </div>

                <div className="todo-add">
                  <input
                    value={newRemaining}
                    onChange={(e) => setNewRemaining(e.target.value)}
                    placeholder="Add remaining work item"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addRemainingItem();
                      }
                    }}
                  />
                  <button type="button" className="ghost" onClick={addRemainingItem}>
                    Add
                  </button>
                </div>

                <ul className="todo-list">
                  {form.workRemaining.length === 0 && (
                    <li className="todo-empty">No remaining work items.</li>
                  )}
                  {form.workRemaining.map((item, index) => (
                    <li key={`rem-${item.text}-${index}`} className="todo-item">
                      {editingRemainingIndex === index ? (
                        <>
                          <div className="todo-item-body todo-edit-body">
                            <input
                              value={editingRemainingText}
                              onChange={(e) =>
                                setEditingRemainingText(e.target.value)
                              }
                              autoFocus
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  saveEditRemaining();
                                }
                                if (e.key === "Escape") {
                                  e.preventDefault();
                                  cancelEditRemaining();
                                }
                              }}
                            />
                            <small>Press Enter to save</small>
                          </div>
                          <div className="todo-item-actions">
                            <button
                              type="button"
                              className="ghost"
                              onClick={saveEditRemaining}
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              className="ghost"
                              onClick={cancelEditRemaining}
                            >
                              Cancel
                            </button>
                          </div>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            className="todo-check"
                            aria-label={`Mark complete: ${item.text}`}
                            onClick={() => completeItem(index)}
                            title="Mark as completed"
                          />
                          <div className="todo-item-body">
                            <span>{item.text}</span>
                            <small>{formatDateTime(item.at)}</small>
                          </div>
                          <div className="todo-item-actions">
                            <button
                              type="button"
                              className="ghost"
                              onClick={() => startEditRemaining(index)}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              className="danger"
                              onClick={() => removeRemaining(index)}
                            >
                              Delete
                            </button>
                          </div>
                        </>
                      )}
                    </li>
                  ))}
                </ul>
              </section>

              <section className="todo-column completed">
                <div className="todo-column-head">
                  <h3>Completed Work</h3>
                  <em>{form.workDone.length}</em>
                </div>
                <ul className="todo-list">
                  {form.workDone.length === 0 && (
                    <li className="todo-empty">No completed work items yet.</li>
                  )}
                  {form.workDone.map((item, index) => (
                    <li
                      key={`done-${item.text}-${index}`}
                      className="todo-item is-done"
                    >
                      <button
                        type="button"
                        className="todo-check is-checked"
                        aria-label={`Move back to remaining: ${item.text}`}
                        onClick={() => reopenItem(index)}
                        title="Move back to remaining"
                      >
                        ✓
                      </button>
                      <div className="todo-item-body">
                        <span>{item.text}</span>
                        <small>{formatDateTime(item.at)}</small>
                      </div>
                      <button
                        type="button"
                        className="danger"
                        onClick={() => removeDone(index)}
                      >
                        Delete
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          </div>

          <div className="form-actions">
            <button type="submit" disabled={busy}>
              {busy ? "Saving..." : editingId == null ? "Add task" : "Update"}
            </button>
            {editingId != null && (
              <button
                type="button"
                className="ghost"
                onClick={() => {
                  setEditingId(null);
                  setForm(emptyForm(workplan));
                  setNewRemaining("");
                  setEditingRemainingIndex(null);
                  setEditingRemainingText("");
                }}
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      </section>
      )}

      <section className="editor-card">
        <div className="admin-task-list-head">
          <h2>
            Tasks ({listedTasks.length}
            {taskFilter !== "all" ? ` / ${workplan.tasks.length}` : ""})
          </h2>
          <div
            className="filter-bar admin-filter-bar"
            role="tablist"
            aria-label="Admin task filters"
          >
            <button
              type="button"
              role="tab"
              aria-selected={taskFilter === "all"}
              className={`filter-btn${taskFilter === "all" ? " is-active" : ""}`}
              onClick={() => setTaskFilter("all")}
            >
              All <em>{workplan.tasks.length}</em>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={taskFilter === "running"}
              className={`filter-btn${taskFilter === "running" ? " is-active" : ""}`}
              onClick={() => setTaskFilter("running")}
            >
              Running <em>{runningCount}</em>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={taskFilter === "completed"}
              className={`filter-btn${taskFilter === "completed" ? " is-active" : ""}`}
              onClick={() => setTaskFilter("completed")}
            >
              Completed <em>{completedCount}</em>
            </button>
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>SL</th>
                <th>Sub phase</th>
                <th>Location</th>
                <th>Description</th>
                <th>Engineer</th>
                <th>Start</th>
                <th>End</th>
                <th>%</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {listedTasks.map((task) => (
                <tr
                  key={task.id}
                  className={
                    task.percentDone >= 100 ? "admin-task-done" : undefined
                  }
                >
                  <td>{task.id}</td>
                  <td>{task.subPhase}</td>
                  <td>{task.location}</td>
                  <td>{task.description}</td>
                  <td>{task.engineer}</td>
                  <td>{task.start}</td>
                  <td>{task.end}</td>
                  <td>
                    {task.percentDone}%
                    {task.percentDone >= 100 ? (
                      <em className="status-badge done admin-pause-tag">
                        Done
                      </em>
                    ) : null}
                    {task.paused ? (
                      <em className="status-badge paused admin-pause-tag">
                        Paused
                      </em>
                    ) : null}
                  </td>
                  <td className="row-actions">
                    {!readOnly && (
                      <>
                        <button
                          type="button"
                          className="ghost"
                          onClick={() => {
                            setEditingId(task.id);
                            setForm(taskToForm(task));
                            setNewRemaining("");
                            setEditingRemainingIndex(null);
                            setEditingRemainingText("");
                            window.scrollTo({ top: 0, behavior: "smooth" });
                          }}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="danger"
                          onClick={() => removeTask(task.id)}
                        >
                          Delete
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
              {listedTasks.length === 0 && (
                <tr>
                  <td colSpan={9} className="empty">
                    No tasks in this filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );

  if (editorOnly) {
    return (
      <CommandShell
        user={currentUser}
        canManageUsers={currentUser?.role === "super_admin"}
        activeNav="projects"
      >
        {body}
      </CommandShell>
    );
  }

  return <div className="admin-shell">{body}</div>;
}
