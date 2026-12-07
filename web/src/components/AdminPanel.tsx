"use client";

import { FormEvent, useMemo, useState } from "react";
import { calcDays } from "@/lib/dates";
import type { Task, Workplan } from "@/lib/types";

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
  percentDone: string;
  workDone: string;
  workRemaining: string;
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
  percentDone: "0",
  workDone: "",
  workRemaining: "",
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
    percentDone: String(task.percentDone),
    workDone: (task.workDone || []).map((item) => item.text).join("\n"),
    workRemaining: (task.workRemaining || [])
      .map((item) => item.text)
      .join("\n"),
  };
}

export function AdminPanel({
  initialWorkplan,
  initiallyAuthed,
}: {
  initialWorkplan: Workplan;
  initiallyAuthed: boolean;
}) {
  const [authed, setAuthed] = useState(initiallyAuthed);
  const [password, setPassword] = useState("");
  const [workplan, setWorkplan] = useState(initialWorkplan);
  const [form, setForm] = useState<FormState>(() => emptyForm(initialWorkplan));
  const [editingId, setEditingId] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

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

  async function refresh() {
    const res = await fetch("/api/workplan", { cache: "no-store" });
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
      body: JSON.stringify({ password }),
    });
    setBusy(false);
    if (!res.ok) {
      setError("Wrong password");
      return;
    }
    setAuthed(true);
    setPassword("");
    setMessage("Logged in");
    await refresh();
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setAuthed(false);
    setEditingId(null);
    setForm(emptyForm(workplan));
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

  async function saveTask(e: FormEvent) {
    e.preventDefault();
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
      percentDone: Number(form.percentDone) || 0,
      workDone: form.workDone.split("\n"),
      workRemaining: form.workRemaining.split("\n"),
    };

    const res = await fetch(
      editingId == null ? "/api/tasks" : `/api/tasks/${editingId}`,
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
    await refresh();
  }

  async function removeTask(id: number) {
    if (!confirm(`Delete task #${id}?`)) return;
    setBusy(true);
    setError("");
    const res = await fetch(`/api/tasks/${id}`, { method: "DELETE" });
    setBusy(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || "Delete failed");
      return;
    }
    if (editingId === id) {
      setEditingId(null);
      setForm(emptyForm(workplan));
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
          <p className="eyebrow">Aarong Center</p>
          <h1>Admin login</h1>
          <p className="hint">One admin user. No signup.</p>
          <label>
            Password
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoFocus
              required
            />
          </label>
          {error && <p className="error">{error}</p>}
          <button type="submit" disabled={busy}>
            {busy ? "Checking..." : "Login"}
          </button>
          <a href="/">← Back to view</a>
        </form>
      </div>
    );
  }

  return (
    <div className="admin-shell">
      <header className="admin-header">
        <div>
          <p className="eyebrow">Admin</p>
          <h1>Workplan editor</h1>
        </div>
        <div className="admin-actions">
          <a href="/" target="_blank" rel="noreferrer">
            Open view page
          </a>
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
          <label>
            % Done
            <input
              type="number"
              min={0}
              max={100}
              value={form.percentDone}
              onChange={(e) =>
                setForm({ ...form, percentDone: e.target.value })
              }
            />
          </label>
          <label className="full-width">
            Completed work (one per line)
            <textarea
              rows={4}
              value={form.workDone}
              onChange={(e) => setForm({ ...form, workDone: e.target.value })}
              placeholder="2 cable laying to push button"
            />
          </label>
          <label className="full-width">
            Remaining work (one per line)
            <textarea
              rows={4}
              value={form.workRemaining}
              onChange={(e) =>
                setForm({ ...form, workRemaining: e.target.value })
              }
              placeholder="Push Button to another push button"
            />
          </label>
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
                }}
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      </section>

      <section className="editor-card">
        <h2>All tasks ({workplan.tasks.length})</h2>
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
              {workplan.tasks.map((task) => (
                <tr key={task.id}>
                  <td>{task.id}</td>
                  <td>{task.subPhase}</td>
                  <td>{task.location}</td>
                  <td>{task.description}</td>
                  <td>{task.engineer}</td>
                  <td>{task.start}</td>
                  <td>{task.end}</td>
                  <td>{task.percentDone}%</td>
                  <td className="row-actions">
                    <button
                      type="button"
                      className="ghost"
                      onClick={() => {
                        setEditingId(task.id);
                        setForm(taskToForm(task));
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
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
