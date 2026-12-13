import { NextResponse } from "next/server";
import { canManageUsers, getSessionUser } from "@/lib/auth";
import {
  createUser,
  listMembershipsForUser,
  listUsers,
} from "@/lib/platform";
import type { PlatformRole } from "@/lib/platform-types";

export async function GET() {
  const user = await getSessionUser();
  if (!user || !canManageUsers(user)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const users = await listUsers();
  const withMemberships = await Promise.all(
    users.map(async (u) => ({
      ...u,
      memberships: await listMembershipsForUser(u.id),
    }))
  );

  return NextResponse.json({ users: withMemberships });
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user || !canManageUsers(user)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as {
    name?: string;
    email?: string;
    password?: string;
    role?: Exclude<PlatformRole, "super_admin">;
  } | null;

  if (!body?.name || !body.email || !body.password) {
    return NextResponse.json(
      { error: "Name, email and password required" },
      { status: 400 }
    );
  }

  try {
    const created = await createUser({
      name: body.name,
      email: body.email,
      password: body.password,
      role: body.role,
    });
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Could not create user";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
