import { cookies } from "next/headers";
import { createHmac, timingSafeEqual } from "crypto";
import {
  ensurePlatform,
  findUserByEmail,
  findUserById,
  getMembership,
  publicUser,
} from "./platform";
import { verifyPasswordHash } from "./password";
import type { PublicUser, User } from "./platform-types";

const COOKIE_NAME = "aarong_admin";
const MAX_AGE_SEC = 60 * 60 * 24 * 14; // 14 days

function getLegacyPassword() {
  return process.env.ADMIN_PASSWORD || "admin123";
}

function getSecret() {
  return process.env.ADMIN_SECRET || `secret-${getLegacyPassword()}`;
}

function sign(value: string) {
  return createHmac("sha256", getSecret()).update(value).digest("hex");
}

function safeEqual(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

/** @deprecated Prefer loginWithCredentials — kept for bootstrap/legacy */
export function verifyPassword(password: string) {
  return safeEqual(password, getLegacyPassword());
}

export async function loginWithCredentials(input: {
  email?: string;
  password: string;
}): Promise<User | null> {
  await ensurePlatform();
  const password = input.password || "";
  if (!password) return null;

  const email = input.email?.trim().toLowerCase();
  if (email) {
    const user = await findUserByEmail(email);
    if (!user) return null;
    if (!verifyPasswordHash(password, user.passwordHash)) return null;
    return user;
  }

  // Legacy: password-only still maps to super admin (same env password)
  if (!verifyPassword(password)) return null;
  const platform = await ensurePlatform();
  const admin =
    platform.users.find((u) => u.role === "super_admin" && u.active) ||
    platform.users[0];
  return admin || null;
}

export async function createSession(userId: string) {
  const issuedAt = Date.now().toString();
  const payload = `${userId}.${issuedAt}`;
  const token = `${payload}.${sign(payload)}`;
  const jar = await cookies();
  jar.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE_SEC,
  });
}

export async function clearSession() {
  const jar = await cookies();
  jar.delete(COOKIE_NAME);
}

function parseSessionToken(
  token: string
): { userId: string; issuedAt: number } | null {
  const parts = token.split(".");
  if (parts.length === 3) {
    const [userId, issuedAt, signature] = parts;
    if (!userId || !issuedAt || !signature) return null;
    const expected = sign(`${userId}.${issuedAt}`);
    if (!safeEqual(signature, expected)) return null;
    const ageMs = Date.now() - Number(issuedAt);
    if (!Number.isFinite(ageMs) || ageMs < 0 || ageMs > MAX_AGE_SEC * 1000) {
      return null;
    }
    return { userId, issuedAt: Number(issuedAt) };
  }

  // Very old tokens: issuedAt.signature (pre-user sessions)
  if (parts.length === 2) {
    const [issuedAt, signature] = parts;
    if (!issuedAt || !signature) return null;
    const expected = sign(issuedAt);
    if (!safeEqual(signature, expected)) return null;
    const ageMs = Date.now() - Number(issuedAt);
    if (!Number.isFinite(ageMs) || ageMs < 0 || ageMs > MAX_AGE_SEC * 1000) {
      return null;
    }
    return { userId: "user-super-admin", issuedAt: Number(issuedAt) };
  }

  return null;
}

export async function getSessionUser(): Promise<User | null> {
  const jar = await cookies();
  const token = jar.get(COOKIE_NAME)?.value;
  if (!token) return null;
  const parsed = parseSessionToken(token);
  if (!parsed) return null;
  return findUserById(parsed.userId);
}

export async function getSessionPublicUser(): Promise<PublicUser | null> {
  const user = await getSessionUser();
  return user ? publicUser(user) : null;
}

export async function isAdminAuthenticated() {
  return Boolean(await getSessionUser());
}

export async function requireUser() {
  const user = await getSessionUser();
  if (!user) return null;
  return user;
}

export function canManageUsers(user: User) {
  return user.role === "super_admin";
}

export function canManageProjects(user: User) {
  return user.role === "super_admin";
}

export function canCreateProjects(user: User) {
  return user.role === "super_admin" || user.role === "project_admin";
}

export async function canUpdateProjectMeta(user: User, projectId: string) {
  if (user.role === "super_admin") return true;
  const membership = await getMembership(user.id, projectId);
  if (!membership) return false;
  return (
    user.role === "project_admin" || membership.role === "project_admin"
  );
}

export async function canAccessProject(user: User, projectId: string) {
  if (user.role === "super_admin") return true;
  return Boolean(await getMembership(user.id, projectId));
}

export async function canEditProject(user: User, projectId: string) {
  if (user.role === "super_admin") return true;
  const membership = await getMembership(user.id, projectId);
  if (!membership) return false;
  return (
    membership.role === "project_admin" || membership.role === "editor"
  );
}

export async function canManageProjectMembers(user: User, projectId: string) {
  if (user.role === "super_admin") return true;
  const membership = await getMembership(user.id, projectId);
  return membership?.role === "project_admin";
}

export async function getProjectAccess(user: User, projectId: string) {
  if (user.role === "super_admin") {
    return {
      access: true,
      canEdit: true,
      canManageMembers: true,
      role: "super_admin" as const,
    };
  }
  const membership = await getMembership(user.id, projectId);
  if (!membership) {
    return {
      access: false,
      canEdit: false,
      canManageMembers: false,
      role: null,
    };
  }
  return {
    access: true,
    canEdit:
      membership.role === "project_admin" || membership.role === "editor",
    canManageMembers: membership.role === "project_admin",
    role: membership.role,
  };
}
