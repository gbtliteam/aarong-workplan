import { NextResponse } from "next/server";
import {
  canAccessProject,
  canEditProject,
  getSessionUser,
} from "@/lib/auth";
import {
  getProject,
  getProjectWorkplan,
  saveProjectWorkplan,
} from "@/lib/platform";
import type { Workplan } from "@/lib/types";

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

  const workplan = await getProjectWorkplan(project);
  return NextResponse.json(workplan);
}

export async function PUT(request: Request, context: Ctx) {
  const user = await getSessionUser();
  const { id } = await context.params;
  if (!user || !(await canEditProject(user, id))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const project = await getProject(id);
  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  const body = (await request.json().catch(() => null)) as Workplan | null;
  if (!body || !Array.isArray(body.tasks)) {
    return NextResponse.json({ error: "Invalid workplan" }, { status: 400 });
  }

  try {
    const saved = await saveProjectWorkplan(project, body);
    return NextResponse.json(saved);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to save workplan";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
