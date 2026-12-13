"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import type { PublicUser } from "@/lib/platform-types";

function navClass(active: boolean) {
  return active ? "cmd-nav-item cmd-nav-item--active" : "cmd-nav-item";
}

export function CommandShell({
  user,
  canManageUsers = false,
  children,
}: {
  user?: PublicUser | null;
  canManageUsers?: boolean;
  children: ReactNode;
}) {
  const pathname = usePathname() || "";
  const onUsers = pathname.startsWith("/admin/users");
  const onProject = pathname.startsWith("/admin/projects/");
  const onOverview =
    pathname === "/admin" ||
    pathname === "/admin/" ||
    (!onUsers && !onProject && pathname.startsWith("/admin"));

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
          <Link
            className={navClass(onOverview && !onProject)}
            href="/admin"
            aria-current={onOverview && !onProject ? "page" : undefined}
          >
            Overview
          </Link>
          <Link
            className={navClass(onProject)}
            href="/admin#projects"
            aria-current={onProject ? "page" : undefined}
          >
            Projects
          </Link>
          {canManageUsers && (
            <Link
              className={navClass(onUsers)}
              href="/admin/users"
              aria-current={onUsers ? "page" : undefined}
            >
              Users & access
            </Link>
          )}
          <a className="cmd-nav-item" href="/" target="_blank" rel="noreferrer">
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
