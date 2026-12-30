import { NextResponse } from "next/server";
import { canManageUsers, getSessionUser } from "@/lib/auth";
import { updateUser } from "@/lib/platform";
import type { PlatformRole } from "@/lib/platform-types";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: Ctx) {
  const user = await getSessionUser();
  if (!user || !canManageUsers(user)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const body = (await request.json().catch(() => null)) as {
    name?: string;
    role?: Exclude<PlatformRole, "super_admin">;
    active?: boolean;
    password?: string;
  } | null;

  if (!body) {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  if (body.password !== undefined && body.password.trim().length < 6) {
    return NextResponse.json(
      { error: "Password must be at least 6 characters" },
      { status: 400 }
    );
  }

  try {
    const updated = await updateUser(id, body);
    return NextResponse.json(updated);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Could not update user";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
