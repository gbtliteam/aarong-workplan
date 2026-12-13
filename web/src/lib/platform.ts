import { promises as fs } from "fs";
import path from "path";
import { randomUUID } from "crypto";
import { Redis } from "@upstash/redis";
import { nowISO } from "./dates";
import { hashPassword } from "./password";
import { getWorkplan, saveWorkplan } from "./store";
import type { Workplan } from "./types";
import type {
  PlatformState,
  Project,
  PublicUser,
  User,
} from "./platform-types";

const REDIS_KEY = "platform:meta";
const FILE_PATH = path.join(process.cwd(), "data", "platform.json");
export const AARONG_PROJECT_ID = "aarong-center";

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

export async function getPlatform(): Promise<PlatformState> {
  if (hasRedis()) {
    const cached = await redis().get<PlatformState>(REDIS_KEY);
    if (cached) return cached;
  } else {
    const file = await readFilePlatform();
    if (file.users.length || file.projects.length) return file;
  }
  return emptyPlatform();
}

export async function savePlatform(data: PlatformState): Promise<PlatformState> {
  if (hasRedis()) {
    await redis().set(REDIS_KEY, data);
    return data;
  }
  await writeFilePlatform(data);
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
    client: "Aarong Center PROJECT",
    submittedBy: "Genesis Engineering Ltd.",
    projectStartDate: "2026-12-07",
    status: "active",
    legacyWorkplan: true,
    createdAt: stamp,
    updatedAt: stamp,
  };
}

/** Ensures platform meta exists. Never mutates aarong:workplan content. */
export async function ensurePlatform(): Promise<PlatformState> {
  const current = await getPlatform();
  let changed = false;
  const next: PlatformState = {
    users: [...current.users],
    projects: [...current.projects],
    members: [...current.members],
  };

  if (next.users.length === 0) {
    next.users.push(seedAdminUser());
    changed = true;
  }

  if (!next.projects.some((p) => p.id === AARONG_PROJECT_ID)) {
    next.projects.unshift(seedAarongProject());
    changed = true;
  }

  if (changed) await savePlatform(next);
  return next;
}

export async function listProjects(): Promise<Project[]> {
  const platform = await ensurePlatform();
  return platform.projects.filter((p) => p.status === "active");
}

export async function getProject(id: string): Promise<Project | null> {
  const platform = await ensurePlatform();
  return platform.projects.find((p) => p.id === id) || null;
}

export async function createProject(input: {
  name: string;
  client: string;
  submittedBy?: string;
  projectStartDate?: string;
}): Promise<Project> {
  const platform = await ensurePlatform();
  const stamp = nowISO();
  const project: Project = {
    id: randomUUID(),
    name: input.name.trim(),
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

function projectWorkplanKey(projectId: string) {
  return `platform:workplan:${projectId}`;
}

export async function getProjectWorkplan(project: Project): Promise<Workplan> {
  if (project.legacyWorkplan) {
    // Public view source — read only through existing store, no schema rewrite
    return getWorkplan();
  }

  if (hasRedis()) {
    const cached = await redis().get<Workplan>(projectWorkplanKey(project.id));
    if (cached) return cached;
  } else {
    try {
      const raw = await fs.readFile(
        path.join(process.cwd(), "data", `workplan-${project.id}.json`),
        "utf8"
      );
      return JSON.parse(raw) as Workplan;
    } catch {
      // fall through
    }
  }

  return {
    title: project.name,
    submittedBy: project.submittedBy,
    client: project.client,
    projectStartDate: project.projectStartDate,
    phases: ["General"],
    tasks: [],
  };
}

export async function saveProjectWorkplan(
  project: Project,
  data: Workplan
): Promise<Workplan> {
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

export function projectSummary(project: Project, workplan: Workplan) {
  const total = workplan.tasks.length;
  const done = workplan.tasks.filter((t) => t.percentDone >= 100).length;
  const paused = workplan.tasks.filter(
    (t) => t.paused && t.percentDone < 100
  ).length;
  const overall =
    total === 0
      ? 0
      : Math.round(
          workplan.tasks.reduce((sum, t) => sum + t.percentDone, 0) / total
        );
  return { total, done, paused, overall, running: total - done };
}
