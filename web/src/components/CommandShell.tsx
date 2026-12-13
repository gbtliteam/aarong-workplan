"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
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
  /** Force which sidebar item stays selected */
  activeNav?: AdminNavKey;
  children: ReactNode;
}) {
  const pathname = usePathname() || "";
  const [hash, setHash] = useState("");

  useEffect(() => {
    const syncHash = () => setHash(window.location.hash || "");
    syncHash();
    window.addEventListener("hashchange", syncHash);
    return () => window.removeEventListener("hashchange", syncHash);
  }, [pathname]);

  const inferred: AdminNavKey = pathname.startsWith("/admin/users")
    ? "users"
    : pathname.startsWith("/admin/projects")
      ? "projects"
      : hash === "#projects"
        ? "projects"
        : "overview";

  const current = activeNav || inferred;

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
            className={navClass(current === "overview")}
            href="/admin"
            aria-current={current === "overview" ? "page" : undefined}
          >
            Overview
          </Link>
          <Link
            className={navClass(current === "projects")}
            href="/admin#projects"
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
