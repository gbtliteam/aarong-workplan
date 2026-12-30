"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FormEvent, useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { PublicUser } from "@/lib/platform-types";

export type AdminNavKey = "overview" | "projects" | "users";

function navClass(active: boolean) {
  return active ? "cmd-nav-item cmd-nav-item--active" : "cmd-nav-item";
}

export function CommandShell({
  user,
  canManageUsers = false,
  activeNav,
  children,
}: {
  user?: PublicUser | null;
  canManageUsers?: boolean;
  activeNav?: AdminNavKey;
  children: ReactNode;
}) {
  const pathname = usePathname() || "";
  const [showPassword, setShowPassword] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const inferred: AdminNavKey = pathname.startsWith("/admin/users")
    ? "users"
    : pathname.startsWith("/admin/projects")
      ? "projects"
      : "overview";

  const current = activeNav || inferred;

  useEffect(() => {
    if (!showPassword) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") closePassword();
    }
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [showPassword]);

  function openPassword() {
    setShowPassword(true);
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setError("");
    setMessage("");
  }

  function closePassword() {
    setShowPassword(false);
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setError("");
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/admin";
  }

  async function changePassword(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    const res = await fetch("/api/auth/password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        currentPassword,
        newPassword,
        confirmPassword,
      }),
    });
    setBusy(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || "Could not change password");
      return;
    }
    setMessage("Password updated");
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
  }

  return (
    <div className="cmd-shell">
      <aside className="cmd-sidebar" aria-label="Admin navigation">
        <div className="cmd-brand">
          <img
            src="/genesis-logo-white.png"
            alt="Genesis Engineering Ltd."
            width={140}
            height={42}
          />
          <strong>Workplan</strong>
        </div>
        <nav className="cmd-nav">
          <Link
            className={navClass(current === "overview")}
            href="/admin"
            aria-current={current === "overview" ? "page" : undefined}
          >
            Overview
          </Link>
          <Link
            className={navClass(current === "projects")}
            href="/admin/projects"
            aria-current={current === "projects" ? "page" : undefined}
          >
            Projects
          </Link>
          {canManageUsers && (
            <Link
              className={navClass(current === "users")}
              href="/admin/users"
              aria-current={current === "users" ? "page" : undefined}
            >
              Users & access
            </Link>
          )}
        </nav>
        <div className="cmd-side-foot">
          <p>
            {user?.name || "Admin"}
            <span>{user?.role?.replace("_", " ") || "user"}</span>
          </p>
          <button type="button" className="ghost" onClick={openPassword}>
            Change password
          </button>
          <button type="button" className="ghost" onClick={logout}>
            Logout
          </button>
        </div>
      </aside>
      <main className="cmd-main">{children}</main>

      {showPassword &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="modal-backdrop"
            onClick={closePassword}
            role="presentation"
          >
            <div
              className="modal-card user-edit-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="change-password-title"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="modal-head">
                <div>
                  <p className="eyebrow">Account</p>
                  <h3 id="change-password-title">Change password</h3>
                  <p className="modal-sub">{user?.email || user?.name}</p>
                </div>
                <button
                  type="button"
                  className="ghost"
                  onClick={closePassword}
                  disabled={busy}
                >
                  Close
                </button>
              </div>

              {(message || error) && (
                <p className={error ? "error banner" : "ok banner"}>
                  {error || message}
                </p>
              )}

              <form className="task-form" onSubmit={changePassword}>
                <label>
                  Current password
                  <input
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    required
                    autoFocus
                    autoComplete="current-password"
                  />
                </label>
                <label>
                  New password
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                    minLength={6}
                    autoComplete="new-password"
                  />
                </label>
                <label>
                  Confirm new password
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    minLength={6}
                    autoComplete="new-password"
                  />
                </label>
                <div className="form-actions">
                  <button type="submit" disabled={busy}>
                    {busy ? "Saving..." : "Update password"}
                  </button>
                  <button
                    type="button"
                    className="ghost"
                    onClick={closePassword}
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
    </div>
  );
}
