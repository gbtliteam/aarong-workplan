import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { getWorkplan, saveWorkplan } from "@/lib/store";
import { normalizeTask } from "@/lib/task";
import type { TaskInput } from "@/lib/types";

export async function POST(request: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as TaskInput | null;
  if (!body) {
    return NextResponse.json({ error: "Invalid task" }, { status: 400 });
  }

  const workplan = await getWorkplan();
  const nextId =
    workplan.tasks.reduce((max, task) => Math.max(max, task.id), 0) + 1;
  const task = normalizeTask(body, nextId);
  workplan.tasks.push(task);

  if (task.phase && !workplan.phases.includes(task.phase)) {
    workplan.phases.push(task.phase);
  }

  try {
    await saveWorkplan(workplan);
    return NextResponse.json(task, { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to save task";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
