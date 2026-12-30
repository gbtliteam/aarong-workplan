"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { CommandShell } from "@/components/CommandShell";
import type { Project, ProjectMember, PublicUser } from "@/lib/platform-types";

type MembershipRow = ProjectMember & {
  project: Project | null;
};

type UserRow = PublicUser & {
  memberships: MembershipRow[];
};

const MEMBER_ROLES: ProjectMember["role"][] = [
  "project_admin",
  "editor",
  "viewer",
];

export function UsersAdmin({
  initialUsers,
  projects,
  currentUser,
}: {
  initialUsers: UserRow[];
  projects: Project[];
  currentUser: PublicUser;
}) {
  const currentUserId = currentUser.id;
  const [users, setUsers] = useState(initialUsers);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] =
    useState<ProjectMember["role"]>("editor");

  const [assignUserId, setAssignUserId] = useState("");
  const [assignProjectId, setAssignProjectId] = useState(projects[0]?.id || "");
  const [assignRole, setAssignRole] =
    useState<ProjectMember["role"]>("editor");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editRole, setEditRole] =
    useState<ProjectMember["role"]>("editor");
  const [editPassword, setEditPassword] = useState("");
  const [editActive, setEditActive] = useState(true);

  const [passwordUserId, setPasswordUserId] = useState<string | null>(null);
  const [adminNewPassword, setAdminNewPassword] = useState("");
  const [adminConfirmPassword, setAdminConfirmPassword] = useState("");

  const assignableUsers = useMemo(
    () => users.filter((u) => u.role !== "super_admin" && u.active),
    [users]
  );

  const editingUser = useMemo(
    () => users.find((u) => u.id === editingId) || null,
    [users, editingId]
  );

  const passwordUser = useMemo(
    () => users.find((u) => u.id === passwordUserId) || null,
    [users, passwordUserId]
  );

  useEffect(() => {
    if (!editingUser && !passwordUser) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        cancelEdit();
        cancelPasswordReset();
      }
    }
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [editingUser, passwordUser]);

  function startEdit(user: UserRow) {
    setEditingId(user.id);
    setEditName(user.name);
    setEditRole(
      user.role === "super_admin" ? "editor" : (user.role as ProjectMember["role"])
    );
    setEditPassword("");
    setEditActive(user.active);
    setError("");
    setMessage("");
  }

  function cancelEdit() {
    setEditingId(null);
    setEditName("");
    setEditPassword("");
  }

  function startPasswordReset(user: UserRow) {
    setPasswordUserId(user.id);
    setAdminNewPassword("");
    setAdminConfirmPassword("");
    setError("");
    setMessage("");
  }

  function cancelPasswordReset() {
    setPasswordUserId(null);
    setAdminNewPassword("");
    setAdminConfirmPassword("");
  }

  async function refresh() {
    const res = await fetch("/api/users", { cache: "no-store" });
    if (!res.ok) return;
    const data = (await res.json()) as { users: UserRow[] };
    setUsers(data.users || []);
  }

  async function createUser(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    const res = await fetch("/api/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, password, role }),
    });
    setBusy(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || "Could not create user");
      return;
    }
    setName("");
    setEmail("");
    setPassword("");
    setMessage("User created");
    await refresh();
  }

  async function toggleActive(user: UserRow) {
    if (user.id === currentUserId || user.role === "super_admin") return;
    setBusy(true);
    setError("");
    const res = await fetch(`/api/users/${user.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !user.active }),
    });
    setBusy(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || "Update failed");
      return;
    }
    setMessage(user.active ? "User deactivated" : "User activated");
    await refresh();
  }

  async function saveEdit(e: FormEvent) {
    e.preventDefault();
    if (!editingUser) return;
    setBusy(true);
    setError("");
    setMessage("");

    const body: {
      name: string;
      role?: ProjectMember["role"];
      active?: boolean;
      password?: string;
    } = {
      name: editName.trim(),
    };

    if (editingUser.role !== "super_admin") {
      body.role = editRole;
      if (editingUser.id !== currentUserId) {
        body.active = editActive;
      }
    }

    if (editPassword.trim()) {
      if (editPassword.trim().length < 6) {
        setBusy(false);
        setError("Password must be at least 6 characters");
        return;
      }
      body.password = editPassword.trim();
    }

    const res = await fetch(`/api/users/${editingUser.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    setBusy(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || "Could not update user");
      return;
    }
    setMessage(`Updated “${editName.trim()}”`);
    cancelEdit();
    await refresh();
  }

  async function saveAdminPassword(e: FormEvent) {
    e.preventDefault();
    if (!passwordUser) return;
    const next = adminNewPassword.trim();
    if (next.length < 6) {
      setError("Password must be at least 6 characters");
      return;
    }
    if (next !== adminConfirmPassword.trim()) {
      setError("New password and confirm password do not match");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    const res = await fetch(`/api/users/${passwordUser.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: next }),
    });
    setBusy(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || "Could not change password");
      return;
    }
    setMessage(`Password updated for “${passwordUser.name}”`);
    cancelPasswordReset();
    await refresh();
  }

  async function assignMember(e: FormEvent) {
    e.preventDefault();
    if (!assignUserId || !assignProjectId) return;
    setBusy(true);
    setError("");
    const res = await fetch(`/api/projects/${assignProjectId}/members`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userId: assignUserId,
        role: assignRole,
      }),
    });
    setBusy(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || "Assign failed");
      return;
    }
    setMessage("Project access assigned");
    await refresh();
  }

  async function removeMembership(userId: string, projectId: string) {
    if (!confirm("Remove this project access?")) return;
    setBusy(true);
    setError("");
    const res = await fetch(`/api/projects/${projectId}/members`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId }),
    });
    setBusy(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || "Remove failed");
      return;
    }
    setMessage("Access removed");
    await refresh();
  }

  return (
    <CommandShell user={currentUser} canManageUsers activeNav="users">
      <header className="cmd-head">
        <div>
          <p className="eyebrow">Access control</p>
          <h1>Users & permissions</h1>
          <p className="hint">
            Create users and assign project access (admin / editor / viewer).
          </p>
        </div>
      </header>

      {(message || error) && (
        <p className={error ? "error banner" : "ok banner"}>
          {error || message}
        </p>
      )}

      <div className="dashboard-split">
        <section className="editor-card">
          <h2>Create user</h2>
          <form className="task-form" onSubmit={createUser}>
            <label>
              Name
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </label>
            <label>
              Email
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </label>
            <label>
              Temporary password
              <input
                type="text"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
              />
            </label>
            <label>
              Default role label
              <select
                value={role}
                onChange={(e) =>
                  setRole(e.target.value as ProjectMember["role"])
                }
              >
                {MEMBER_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r.replace("_", " ")}
                  </option>
                ))}
              </select>
            </label>
            <div className="form-actions">
              <button type="submit" disabled={busy}>
                {busy ? "Saving..." : "Create user"}
              </button>
            </div>
          </form>
        </section>

        <section className="editor-card">
          <h2>Assign project access</h2>
          <form className="task-form" onSubmit={assignMember}>
            <label>
              User
              <select
                value={assignUserId}
                onChange={(e) => setAssignUserId(e.target.value)}
                required
              >
                <option value="">Select user</option>
                {assignableUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.email})
                  </option>
                ))}
              </select>
            </label>
            <label>
              Project
              <select
                value={assignProjectId}
                onChange={(e) => setAssignProjectId(e.target.value)}
                required
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Access
              <select
                value={assignRole}
                onChange={(e) =>
                  setAssignRole(e.target.value as ProjectMember["role"])
                }
              >
                <option value="project_admin">Project admin</option>
                <option value="editor">Editor</option>
                <option value="viewer">Viewer (read only)</option>
              </select>
            </label>
            <div className="form-actions">
              <button type="submit" disabled={busy || !assignUserId}>
                {busy ? "Saving..." : "Assign access"}
              </button>
            </div>
          </form>
        </section>
      </div>

      <section className="editor-card">
        <h2>All users ({users.length})</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Project access</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.id}>
                  <td>{user.name}</td>
                  <td>{user.email}</td>
                  <td>{user.role.replace("_", " ")}</td>
                  <td>
                    {user.role === "super_admin" ? (
                      <em className="status-badge done">All projects</em>
                    ) : user.memberships.length === 0 ? (
                      <span className="empty">None</span>
                    ) : (
                      <ul className="access-list">
                        {user.memberships.map((m) => (
                          <li key={`${m.userId}-${m.projectId}`}>
                            <span>
                              {m.project?.name || m.projectId} ·{" "}
                              {m.role.replace("_", " ")}
                            </span>
                            <button
                              type="button"
                              className="danger"
                              onClick={() =>
                                removeMembership(m.userId, m.projectId)
                              }
                            >
                              Remove
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </td>
                  <td>{user.active ? "Active" : "Off"}</td>
                  <td className="row-actions">
                    <button
                      type="button"
                      className="ghost"
                      onClick={() => startEdit(user)}
                      disabled={busy}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="ghost"
                      onClick={() => startPasswordReset(user)}
                      disabled={busy}
                    >
                      Set password
                    </button>
                    {user.role !== "super_admin" &&
                      user.id !== currentUserId && (
                        <button
                          type="button"
                          className="ghost"
                          onClick={() => toggleActive(user)}
                          disabled={busy}
                        >
                          {user.active ? "Deactivate" : "Activate"}
                        </button>
                      )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {editingUser &&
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
              aria-labelledby="edit-user-title"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="modal-head">
                <div>
                  <p className="eyebrow">Users</p>
                  <h3 id="edit-user-title">Edit user</h3>
                  <p className="modal-sub">
                    {editingUser.email}
                    {editingUser.role === "super_admin"
                      ? " · Super admin (name / password only)"
                      : ""}
                  </p>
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
                  Name
                  <input
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    required
                    autoFocus
                  />
                </label>
                {editingUser.role !== "super_admin" && (
                  <label>
                    Role
                    <select
                      value={editRole}
                      onChange={(e) =>
                        setEditRole(e.target.value as ProjectMember["role"])
                      }
                    >
                      {MEMBER_ROLES.map((r) => (
                        <option key={r} value={r}>
                          {r.replace("_", " ")}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {editingUser.role !== "super_admin" &&
                  editingUser.id !== currentUserId && (
                    <label>
                      Status
                      <select
                        value={editActive ? "active" : "off"}
                        onChange={(e) =>
                          setEditActive(e.target.value === "active")
                        }
                      >
                        <option value="active">Active</option>
                        <option value="off">Off</option>
                      </select>
                    </label>
                  )}
                <label>
                  New password (optional)
                  <input
                    type="text"
                    value={editPassword}
                    onChange={(e) => setEditPassword(e.target.value)}
                    placeholder="Leave blank to keep current — current password not needed"
                  />
                </label>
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

      {passwordUser &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="modal-backdrop"
            onClick={cancelPasswordReset}
            role="presentation"
          >
            <div
              className="modal-card user-edit-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="set-password-title"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="modal-head">
                <div>
                  <p className="eyebrow">Users</p>
                  <h3 id="set-password-title">Set password</h3>
                  <p className="modal-sub">
                    {passwordUser.name} · {passwordUser.email}
                  </p>
                </div>
                <button
                  type="button"
                  className="ghost"
                  onClick={cancelPasswordReset}
                  disabled={busy}
                >
                  Close
                </button>
              </div>

              {error && <p className="error banner">{error}</p>}

              <form className="task-form" onSubmit={saveAdminPassword}>
                <p className="hint">
                  Admin can set a new password without the user&apos;s current
                  password.
                </p>
                <label>
                  New password
                  <input
                    type="text"
                    value={adminNewPassword}
                    onChange={(e) => setAdminNewPassword(e.target.value)}
                    required
                    minLength={6}
                    autoFocus
                  />
                </label>
                <label>
                  Confirm new password
                  <input
                    type="text"
                    value={adminConfirmPassword}
                    onChange={(e) => setAdminConfirmPassword(e.target.value)}
                    required
                    minLength={6}
                  />
                </label>
                <div className="form-actions">
                  <button type="submit" disabled={busy}>
                    {busy ? "Saving..." : "Update password"}
                  </button>
                  <button
                    type="button"
                    className="ghost"
                    onClick={cancelPasswordReset}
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
