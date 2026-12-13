"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import type { PublicUser } from "@/lib/platform-types";

export function CommandShell({
  user,
  canManageUsers = false,
  children,
}: {
  user?: PublicUser | null;
  canManageUsers?: boolean;
  children: ReactNode;
}) {
  const pathname = usePathname() || "/admin";
  const onUsers = pathname.startsWith("/admin/users");
  const onProject = pathname.startsWith("/admin/projects/");
  const onOverview = pathname === "/admin" || pathname === "/admin/";

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/admin";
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
          <a
            className={onOverview ? "is-active" : undefined}
            href="/admin"
            aria-current={onOverview ? "page" : undefined}
          >
            Overview
          </a>
          <a
            className={onProject ? "is-active" : undefined}
            href="/admin"
            aria-current={onProject ? "page" : undefined}
          >
            Projects
          </a>
          {canManageUsers && (
            <a
              className={onUsers ? "is-active" : undefined}
              href="/admin/users"
              aria-current={onUsers ? "page" : undefined}
            >
              Users & access
            </a>
          )}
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
      <main className="cmd-main">{children}</main>
    </div>
  );
}
