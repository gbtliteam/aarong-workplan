import { NextResponse } from "next/server";
import { canEditProject, getSessionUser } from "@/lib/auth";
import {
  getProject,
  getProjectWorkplan,
  saveProjectWorkplan,
} from "@/lib/platform";
import { normalizeTask } from "@/lib/task";
import type { TaskInput } from "@/lib/types";

type Ctx = { params: Promise<{ id: string; taskId: string }> };

export async function PUT(request: Request, context: Ctx) {
  const user = await getSessionUser();
  const { id, taskId } = await context.params;
  if (!user || !(await canEditProject(user, id))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const numericId = Number(taskId);
  if (!Number.isFinite(numericId)) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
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
  const index = workplan.tasks.findIndex((task) => task.id === numericId);
  if (index < 0) {
    return NextResponse.json({ error: "Task not found" }, { status: 404 });
  }

  workplan.tasks[index] = normalizeTask(
    body,
    numericId,
    workplan.tasks[index]
  );

  if (
    workplan.tasks[index].phase &&
    !workplan.phases.includes(workplan.tasks[index].phase)
  ) {
    workplan.phases.push(workplan.tasks[index].phase);
  }

  try {
    await saveProjectWorkplan(project, workplan);
    return NextResponse.json(workplan.tasks[index]);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to save task";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(_request: Request, context: Ctx) {
  const user = await getSessionUser();
  const { id, taskId } = await context.params;
  if (!user || !(await canEditProject(user, id))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const numericId = Number(taskId);
  if (!Number.isFinite(numericId)) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }

  const project = await getProject(id);
  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  const workplan = await getProjectWorkplan(project);
  const nextTasks = workplan.tasks.filter((task) => task.id !== numericId);
  if (nextTasks.length === workplan.tasks.length) {
    return NextResponse.json({ error: "Task not found" }, { status: 404 });
  }

  workplan.tasks = nextTasks;

  try {
    await saveProjectWorkplan(project, workplan);
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to delete task";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
