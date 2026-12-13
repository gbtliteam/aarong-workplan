import { NextResponse } from "next/server";
import {
  canManageProjectMembers,
  getSessionUser,
} from "@/lib/auth";
import {
  getProject,
  listMembers,
  removeProjectMember,
  setProjectMember,
} from "@/lib/platform";
import type { ProjectMember } from "@/lib/platform-types";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: Ctx) {
  const user = await getSessionUser();
  const { id } = await context.params;
  if (!user || !(await canManageProjectMembers(user, id))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const project = await getProject(id);
  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  return NextResponse.json({ members: await listMembers(id) });
}

export async function PUT(request: Request, context: Ctx) {
  const user = await getSessionUser();
  const { id } = await context.params;
  if (!user || !(await canManageProjectMembers(user, id))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as {
    userId?: string;
    role?: ProjectMember["role"];
  } | null;

  if (!body?.userId || !body.role) {
    return NextResponse.json(
      { error: "userId and role required" },
      { status: 400 }
    );
  }

  if (!["project_admin", "editor", "viewer"].includes(body.role)) {
    return NextResponse.json({ error: "Invalid role" }, { status: 400 });
  }

  try {
    const member = await setProjectMember({
      userId: body.userId,
      projectId: id,
      role: body.role,
    });
    return NextResponse.json(member);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Could not assign member";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(request: Request, context: Ctx) {
  const user = await getSessionUser();
  const { id } = await context.params;
  if (!user || !(await canManageProjectMembers(user, id))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as {
    userId?: string;
  } | null;

  if (!body?.userId) {
    return NextResponse.json({ error: "userId required" }, { status: 400 });
  }

  try {
    await removeProjectMember(body.userId, id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Could not remove member";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
