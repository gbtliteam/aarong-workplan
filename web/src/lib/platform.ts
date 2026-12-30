import { promises as fs } from "fs";
import path from "path";
import { randomUUID } from "crypto";
import { cache } from "react";
import { Redis } from "@upstash/redis";
import { nowISO } from "./dates";
import { hashPassword, verifyPasswordHash } from "./password";
import { getWorkplan, saveWorkplan } from "./store";
import type { Workplan } from "./types";
import type {
  PlatformRole,
  PlatformState,
  Project,
  ProjectMember,
  PublicUser,
  User,
} from "./platform-types";

export type MemberRole = ProjectMember["role"];

export { dashboardKpis, projectSummary } from "./dashboard";

const REDIS_KEY = "platform:meta";
const FILE_PATH = path.join(process.cwd(), "data", "platform.json");
export const AARONG_PROJECT_ID = "aarong-center";
export const AARONG_PROJECT_SLUG = "aarong";

const RESERVED_SLUGS = new Set([
  "admin",
  "api",
  "login",
  "logout",
  "favicon.ico",
  "robots.txt",
  "sitemap.xml",
]);

function hasRedis() {
  return Boolean(
    process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
  );
}

function redis() {
  return Redis.fromEnv();
}

function emptyPlatform(): PlatformState {
  return { users: [], projects: [], members: [] };
}

function toPublicUser(user: User): PublicUser {
  const { passwordHash: _, ...rest } = user;
  return rest;
}

async function readFilePlatform(): Promise<PlatformState> {
  try {
    const raw = await fs.readFile(FILE_PATH, "utf8");
    return JSON.parse(raw) as PlatformState;
  } catch {
    return emptyPlatform();
  }
}

async function writeFilePlatform(data: PlatformState) {
  await fs.mkdir(path.dirname(FILE_PATH), { recursive: true });
  await fs.writeFile(FILE_PATH, JSON.stringify(data, null, 2), "utf8");
}

const PROCESS_TTL_MS = 4000;
let processPlatform: { at: number; data: PlatformState } | null = null;
const requestPlatform = cache((): { data: PlatformState | null } => ({
  data: null,
}));
const requestWorkplans = cache(
  (): Map<string, Workplan> => new Map()
);

function rememberPlatform(data: PlatformState) {
  requestPlatform().data = data;
  processPlatform = { at: Date.now(), data };
}

async function readPlatformUncached(): Promise<PlatformState> {
  if (hasRedis()) {
    const cached = await redis().get<PlatformState>(REDIS_KEY);
    if (cached) return cached;
  } else {
    const file = await readFilePlatform();
    if (file.users.length || file.projects.length) return file;
  }
  return emptyPlatform();
}

export async function getPlatform(): Promise<PlatformState> {
  const slot = requestPlatform();
  if (slot.data) return slot.data;

  if (
    processPlatform &&
    Date.now() - processPlatform.at < PROCESS_TTL_MS
  ) {
    slot.data = processPlatform.data;
    return slot.data;
  }

  const data = await readPlatformUncached();
  rememberPlatform(data);
  return data;
}

export async function savePlatform(data: PlatformState): Promise<PlatformState> {
  if (hasRedis()) {
    await redis().set(REDIS_KEY, data);
    rememberPlatform(data);
    return data;
  }
  await writeFilePlatform(data);
  rememberPlatform(data);
  return data;
}

function seedAdminUser(): User {
  const email = (
    process.env.ADMIN_EMAIL || "admin@genesis.local"
  ).toLowerCase();
  const password = process.env.ADMIN_PASSWORD || "admin123";
  return {
    id: "user-super-admin",
    name: process.env.ADMIN_NAME || "Super Admin",
    email,
    passwordHash: hashPassword(password),
    role: "super_admin",
    active: true,
    createdAt: nowISO(),
  };
}

function seedAarongProject(): Project {
  const stamp = nowISO();
  return {
    id: AARONG_PROJECT_ID,
    name: "Aarong Center",
    slug: AARONG_PROJECT_SLUG,
    client: "Aarong Center PROJECT",
    submittedBy: "Genesis Engineering Ltd.",
    projectStartDate: "2026-12-07",
    status: "active",
    legacyWorkplan: true,
    createdAt: stamp,
    updatedAt: stamp,
  };
}

/** URL-safe slug from a name (lowercase, hyphens). */
export function slugify(input: string): string {
  const base = input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
  return base || "project";
}

export function isReservedSlug(slug: string): boolean {
  return RESERVED_SLUGS.has(slug.trim().toLowerCase());
}

function uniqueSlug(
  desired: string,
  projects: Project[],
  excludeId?: string
): string {
  let base = slugify(desired);
  if (isReservedSlug(base)) base = `p-${base}`;
  const taken = new Set(
    projects
      .filter((p) => p.id !== excludeId && p.slug)
      .map((p) => p.slug.toLowerCase())
  );
  if (!taken.has(base)) return base;
  let n = 2;
  while (taken.has(`${base}-${n}`)) n += 1;
  return `${base}-${n}`;
}

/** Ensures platform meta exists. Never mutates aarong:workplan content. */
export async function ensurePlatform(): Promise<PlatformState> {
  const current = await getPlatform();
  let changed = false;
  const next: PlatformState = {
    users: [...current.users],
    projects: [...current.projects],
    members: [...current.members],
    seededAarong: current.seededAarong,
  };

  if (next.users.length === 0) {
    next.users.push(seedAdminUser());
    changed = true;
  }

  if (
    !next.seededAarong &&
    !next.projects.some((p) => p.id === AARONG_PROJECT_ID)
  ) {
    next.projects.unshift(seedAarongProject());
    changed = true;
  }

  if (
    !next.seededAarong &&
    next.projects.some((p) => p.id === AARONG_PROJECT_ID)
  ) {
    next.seededAarong = true;
    changed = true;
  }

  // Backfill missing slugs for older platform:meta records
  const filled: Project[] = [];
  for (const project of next.projects) {
    if (project.slug?.trim()) {
      filled.push(project);
      continue;
    }
    changed = true;
    const preferred =
      project.id === AARONG_PROJECT_ID
        ? AARONG_PROJECT_SLUG
        : project.name || project.id;
    filled.push({
      ...project,
      slug: uniqueSlug(preferred, filled, project.id),
    });
  }
  next.projects = filled;

  if (changed) await savePlatform(next);
  return next;
}

export async function listProjects(): Promise<Project[]> {
  const platform = await ensurePlatform();
  return platform.projects.filter((p) => p.status === "active");
}

export async function listProjectsForUser(user: User): Promise<Project[]> {
  const projects = await listProjects();
  if (user.role === "super_admin") return projects;
  const platform = await ensurePlatform();
  const allowed = new Set(
    platform.members
      .filter((m) => m.userId === user.id)
      .map((m) => m.projectId)
  );
  return projects.filter((p) => allowed.has(p.id));
}

export async function getMembership(
  userId: string,
  projectId: string
): Promise<ProjectMember | null> {
  const platform = await ensurePlatform();
  return (
    platform.members.find(
      (m) => m.userId === userId && m.projectId === projectId
    ) || null
  );
}

export async function listMembers(projectId: string) {
  const platform = await ensurePlatform();
  const rows = platform.members.filter((m) => m.projectId === projectId);
  return rows.map((m) => {
    const user = platform.users.find((u) => u.id === m.userId);
    return {
      ...m,
      user: user ? toPublicUser(user) : null,
    };
  });
}

export async function listUsers(): Promise<PublicUser[]> {
  const platform = await ensurePlatform();
  return platform.users.map(toPublicUser);
}

export async function createUser(input: {
  name: string;
  email: string;
  password: string;
  role?: Exclude<PlatformRole, "super_admin">;
}): Promise<PublicUser> {
  const platform = await ensurePlatform();
  const email = input.email.trim().toLowerCase();
  if (!email || !input.password || !input.name.trim()) {
    throw new Error("Name, email and password are required");
  }
  if (platform.users.some((u) => u.email === email)) {
    throw new Error("Email already exists");
  }

  const user: User = {
    id: randomUUID(),
    name: input.name.trim(),
    email,
    passwordHash: hashPassword(input.password),
    role: input.role || "viewer",
    active: true,
    createdAt: nowISO(),
  };
  platform.users.push(user);
  await savePlatform(platform);
  return toPublicUser(user);
}

export async function updateUser(
  id: string,
  input: {
    name?: string;
    role?: Exclude<PlatformRole, "super_admin">;
    active?: boolean;
    password?: string;
  }
): Promise<PublicUser> {
  const platform = await ensurePlatform();
  const index = platform.users.findIndex((u) => u.id === id);
  if (index < 0) throw new Error("User not found");
  const current = platform.users[index];
  if (current.role === "super_admin") {
    // Allow rename/password only for super admin accounts
    platform.users[index] = {
      ...current,
      name: input.name?.trim() || current.name,
      passwordHash: input.password
        ? hashPassword(input.password)
        : current.passwordHash,
    };
  } else {
    platform.users[index] = {
      ...current,
      name: input.name?.trim() || current.name,
      role: input.role || current.role,
      active: typeof input.active === "boolean" ? input.active : current.active,
      passwordHash: input.password
        ? hashPassword(input.password)
        : current.passwordHash,
    };
  }
  await savePlatform(platform);
  return toPublicUser(platform.users[index]);
}

export async function changeOwnPassword(
  userId: string,
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const platform = await ensurePlatform();
  const index = platform.users.findIndex((u) => u.id === userId && u.active);
  if (index < 0) throw new Error("User not found");

  const current = platform.users[index];
  if (!verifyPasswordHash(currentPassword, current.passwordHash)) {
    throw new Error("Current password is incorrect");
  }
  if (newPassword.trim().length < 6) {
    throw new Error("New password must be at least 6 characters");
  }
  if (currentPassword === newPassword) {
    throw new Error("New password must be different");
  }

  platform.users[index] = {
    ...current,
    passwordHash: hashPassword(newPassword),
  };
  await savePlatform(platform);
}

export async function setProjectMember(input: {
  userId: string;
  projectId: string;
  role: MemberRole;
}): Promise<ProjectMember> {
  const platform = await ensurePlatform();
  const user = platform.users.find((u) => u.id === input.userId);
  const project = platform.projects.find((p) => p.id === input.projectId);
  if (!user || !user.active) throw new Error("User not found");
  if (!project) throw new Error("Project not found");
  if (user.role === "super_admin") {
    throw new Error("Super admin already has full access");
  }

  const existing = platform.members.findIndex(
    (m) => m.userId === input.userId && m.projectId === input.projectId
  );
  const member: ProjectMember = {
    userId: input.userId,
    projectId: input.projectId,
    role: input.role,
  };
  if (existing >= 0) platform.members[existing] = member;
  else platform.members.push(member);
  await savePlatform(platform);
  return member;
}

export async function removeProjectMember(userId: string, projectId: string) {
  const platform = await ensurePlatform();
  const next = platform.members.filter(
    (m) => !(m.userId === userId && m.projectId === projectId)
  );
  if (next.length === platform.members.length) {
    throw new Error("Membership not found");
  }
  platform.members = next;
  await savePlatform(platform);
}

export async function listMembershipsForUser(userId: string) {
  const platform = await ensurePlatform();
  return platform.members
    .filter((m) => m.userId === userId)
    .map((m) => {
      const project = platform.projects.find((p) => p.id === m.projectId);
      return { ...m, project: project || null };
    });
}

export async function getProject(id: string): Promise<Project | null> {
  const platform = await ensurePlatform();
  return platform.projects.find((p) => p.id === id) || null;
}

export async function getProjectBySlug(slug: string): Promise<Project | null> {
  const key = slug.trim().toLowerCase();
  if (!key || isReservedSlug(key)) return null;
  const platform = await ensurePlatform();
  return (
    platform.projects.find(
      (p) => p.status === "active" && p.slug?.toLowerCase() === key
    ) || null
  );
}

export async function createProject(input: {
  name: string;
  client: string;
  slug?: string;
  submittedBy?: string;
  projectStartDate?: string;
}): Promise<Project> {
  const platform = await ensurePlatform();
  const stamp = nowISO();
  let slug: string;
  if (input.slug?.trim()) {
    const wanted = slugify(input.slug);
    if (isReservedSlug(wanted)) {
      throw new Error("This URL slug is reserved");
    }
    if (
      platform.projects.some((p) => p.slug?.toLowerCase() === wanted)
    ) {
      throw new Error("This URL slug is already in use");
    }
    slug = wanted;
  } else {
    slug = uniqueSlug(input.name.trim(), platform.projects);
  }
  const project: Project = {
    id: randomUUID(),
    name: input.name.trim(),
    slug,
    client: input.client.trim() || input.name.trim(),
    submittedBy: input.submittedBy?.trim() || "Genesis Engineering Ltd.",
    projectStartDate: input.projectStartDate || stamp.slice(0, 10),
    status: "active",
    legacyWorkplan: false,
    createdAt: stamp,
    updatedAt: stamp,
  };

  const emptyWorkplan: Workplan = {
    title: project.name,
    submittedBy: project.submittedBy,
    client: project.client,
    projectStartDate: project.projectStartDate,
    phases: ["General"],
    tasks: [],
  };

  await saveProjectWorkplan(project, emptyWorkplan);
  platform.projects.push(project);
  await savePlatform(platform);
  return project;
}

export async function updateProject(
  id: string,
  input: {
    name?: string;
    client?: string;
    slug?: string;
    submittedBy?: string;
    projectStartDate?: string;
    tempStop?: boolean;
    tempStopReason?: string;
  }
): Promise<Project> {
  const platform = await ensurePlatform();
  const index = platform.projects.findIndex((p) => p.id === id);
  if (index < 0) throw new Error("Project not found");

  const current = platform.projects[index];
  let nextSlug = current.slug;

  if (typeof input.slug === "string" && input.slug.trim()) {
    const wanted = slugify(input.slug);
    if (isReservedSlug(wanted)) {
      throw new Error("This URL slug is reserved");
    }
    if (
      platform.projects.some(
        (p) => p.id !== id && p.slug?.toLowerCase() === wanted
      )
    ) {
      throw new Error("This URL slug is already in use");
    }
    nextSlug = wanted;
  }

  const nextTempStop =
    typeof input.tempStop === "boolean" ? input.tempStop : current.tempStop;
  const nextTempStopReason =
    typeof input.tempStopReason === "string"
      ? input.tempStopReason.trim()
      : current.tempStopReason;

  const updated: Project = {
    ...current,
    name: input.name?.trim() || current.name,
    client: input.client?.trim() || current.client,
    slug: nextSlug,
    submittedBy: input.submittedBy?.trim() || current.submittedBy,
    projectStartDate:
      input.projectStartDate?.trim() || current.projectStartDate,
    tempStop: Boolean(nextTempStop),
    tempStopReason: nextTempStop ? nextTempStopReason || "" : "",
    updatedAt: nowISO(),
  };

  platform.projects[index] = updated;
  await savePlatform(platform);

  // Only sync workplan header if header metadata actually changed
  const headerChanged =
    updated.name !== current.name ||
    updated.client !== current.client ||
    updated.submittedBy !== current.submittedBy ||
    updated.projectStartDate !== current.projectStartDate;

  if (headerChanged) {
    const workplan = await getProjectWorkplan(updated);
    const synced: Workplan = {
      ...workplan,
      title: updated.name,
      client: updated.client,
      submittedBy: updated.submittedBy,
      projectStartDate: updated.projectStartDate,
    };
    await saveProjectWorkplan(updated, synced);
  }

  return updated;
}

export async function deleteProject(id: string): Promise<Project> {
  const platform = await ensurePlatform();
  const project = platform.projects.find((p) => p.id === id);
  if (!project) throw new Error("Project not found");

  platform.projects = platform.projects.filter((p) => p.id !== id);
  platform.members = platform.members.filter((m) => m.projectId !== id);
  await savePlatform(platform);

  // Never delete aarong:workplan. Only drop isolated project stores.
  if (!project.legacyWorkplan) {
    if (hasRedis()) {
      await redis().del(projectWorkplanKey(project.id));
    } else {
      try {
        await fs.unlink(
          path.join(process.cwd(), "data", `workplan-${project.id}.json`)
        );
      } catch {
        // already gone
      }
    }
  }

  return project;
}

function projectWorkplanKey(projectId: string) {
  return `platform:workplan:${projectId}`;
}

export async function getProjectWorkplan(project: Project): Promise<Workplan> {
  const memo = requestWorkplans();
  const hit = memo.get(project.id);
  if (hit) return hit;

  let data: Workplan;
  if (project.legacyWorkplan) {
    // Public view source — read only through existing store, no schema rewrite
    data = await getWorkplan();
  } else if (hasRedis()) {
    const cached = await redis().get<Workplan>(projectWorkplanKey(project.id));
    data = cached || {
      title: project.name,
      submittedBy: project.submittedBy,
      client: project.client,
      projectStartDate: project.projectStartDate,
      phases: ["General"],
      tasks: [],
    };
  } else {
    try {
      const raw = await fs.readFile(
        path.join(process.cwd(), "data", `workplan-${project.id}.json`),
        "utf8"
      );
      data = JSON.parse(raw) as Workplan;
    } catch {
      data = {
        title: project.name,
        submittedBy: project.submittedBy,
        client: project.client,
        projectStartDate: project.projectStartDate,
        phases: ["General"],
        tasks: [],
      };
    }
  }

  memo.set(project.id, data);
  return data;
}

export async function saveProjectWorkplan(
  project: Project,
  data: Workplan
): Promise<Workplan> {
  requestWorkplans().set(project.id, data);

  if (project.legacyWorkplan) {
    return saveWorkplan(data);
  }

  if (hasRedis()) {
    await redis().set(projectWorkplanKey(project.id), data);
    return data;
  }

  const file = path.join(process.cwd(), "data", `workplan-${project.id}.json`);
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, JSON.stringify(data, null, 2), "utf8");
  return data;
}

export async function findUserByEmail(email: string): Promise<User | null> {
  const platform = await ensurePlatform();
  const key = email.trim().toLowerCase();
  return platform.users.find((u) => u.email === key && u.active) || null;
}

export async function findUserById(id: string): Promise<User | null> {
  const platform = await ensurePlatform();
  return platform.users.find((u) => u.id === id && u.active) || null;
}

export function publicUser(user: User): PublicUser {
  return toPublicUser(user);
}
