import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { getWorkplan, saveWorkplan } from "@/lib/store";
import { normalizeTask } from "@/lib/task";
import type { TaskInput } from "@/lib/types";

type Params = { params: Promise<{ id: string }> };

export async function PUT(request: Request, { params }: Params) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: idRaw } = await params;
  const id = Number(idRaw);
  if (!Number.isFinite(id)) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }

  const body = (await request.json().catch(() => null)) as TaskInput | null;
  if (!body) {
    return NextResponse.json({ error: "Invalid task" }, { status: 400 });
  }

  const workplan = await getWorkplan();
  const index = workplan.tasks.findIndex((task) => task.id === id);
  if (index < 0) {
    return NextResponse.json({ error: "Task not found" }, { status: 404 });
  }

  workplan.tasks[index] = normalizeTask(body, id, workplan.tasks[index]);

  if (
    workplan.tasks[index].phase &&
    !workplan.phases.includes(workplan.tasks[index].phase)
  ) {
    workplan.phases.push(workplan.tasks[index].phase);
  }

  try {
    await saveWorkplan(workplan);
    return NextResponse.json(workplan.tasks[index]);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to update task";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: idRaw } = await params;
  const id = Number(idRaw);
  if (!Number.isFinite(id)) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }

  const workplan = await getWorkplan();
  const nextTasks = workplan.tasks.filter((task) => task.id !== id);
  if (nextTasks.length === workplan.tasks.length) {
    return NextResponse.json({ error: "Task not found" }, { status: 404 });
  }

  workplan.tasks = nextTasks;

  try {
    await saveWorkplan(workplan);
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to delete task";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
