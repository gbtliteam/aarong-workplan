import { NextResponse } from "next/server";
import {
  canAccessProject,
  canManageProjects,
  canUpdateProjectMeta,
  getSessionUser,
} from "@/lib/auth";
import { deleteProject, getProject, updateProject } from "@/lib/platform";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: Ctx) {
  const user = await getSessionUser();
  const { id } = await context.params;
  if (!user || !(await canAccessProject(user, id))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const project = await getProject(id);
  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  return NextResponse.json(project);
}

export async function PATCH(request: Request, context: Ctx) {
  const user = await getSessionUser();
  const { id } = await context.params;
  if (!user || !(await canUpdateProjectMeta(user, id))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = (await request.json().catch(() => null)) as {
    name?: string;
    client?: string;
    slug?: string;
    submittedBy?: string;
    projectStartDate?: string;
    tempStop?: boolean;
    tempStopReason?: string;
  } | null;

  if (!body) {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  if (body.name !== undefined && !body.name.trim()) {
    return NextResponse.json({ error: "Project name required" }, { status: 400 });
  }

  try {
    const project = await updateProject(id, body);
    return NextResponse.json(project);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Could not update project";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(_request: Request, context: Ctx) {
  const user = await getSessionUser();
  if (!user || !canManageProjects(user)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  try {
    const project = await deleteProject(id);
    return NextResponse.json({ ok: true, project });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Could not delete project";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
