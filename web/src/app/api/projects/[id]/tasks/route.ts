import { NextResponse } from "next/server";
import { canEditProject, getSessionUser } from "@/lib/auth";
import {
  getProject,
  getProjectWorkplan,
  saveProjectWorkplan,
} from "@/lib/platform";
import { normalizeTask } from "@/lib/task";
import type { TaskInput } from "@/lib/types";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: Ctx) {
  const user = await getSessionUser();
  const { id } = await context.params;
  if (!user || !(await canEditProject(user, id))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const project = await getProject(id);
  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  const body = (await request.json().catch(() => null)) as TaskInput | null;
  if (!body) {
    return NextResponse.json({ error: "Invalid task" }, { status: 400 });
  }

  const workplan = await getProjectWorkplan(project);
  const nextId =
    workplan.tasks.reduce((max, task) => Math.max(max, task.id), 0) + 1;
  const task = normalizeTask(body, nextId);
  workplan.tasks.push(task);

  if (task.phase && !workplan.phases.includes(task.phase)) {
    workplan.phases.push(task.phase);
  }

  try {
    await saveProjectWorkplan(project, workplan);
    return NextResponse.json(task, { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to save task";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
