import { calcDays, nowISO } from "./dates";
import type { Task, TaskInput } from "./types";

export function normalizeLines(value?: string[] | string | null): string[] {
  if (!value) return [];
  const lines = Array.isArray(value) ? value : String(value).split("\n");
  return lines
    .map((line) => line.replace(/^\s*\d+[\).\-\s]*/, "").trim())
    .filter(Boolean);
}

export function normalizeTask(
  input: TaskInput,
  id: number,
  previous?: Task
): Task {
  const start = input.start || "";
  const end = input.end || "";
  const workDone = normalizeLines(input.workDone);
  const workRemaining = normalizeLines(input.workRemaining);
  const prevDone = JSON.stringify(previous?.workDone || []);
  const prevRemaining = JSON.stringify(previous?.workRemaining || []);
  const nextDone = JSON.stringify(workDone);
  const nextRemaining = JSON.stringify(workRemaining);
  const workChanged =
    !previous || prevDone !== nextDone || prevRemaining !== nextRemaining;
  const stamp = nowISO();

  return {
    id,
    phase: input.phase?.trim() || "Detection System Work",
    subPhase: input.subPhase?.trim() || "",
    location: input.location?.trim() || "",
    description: input.description?.trim() || "",
    manpower: Number(input.manpower) || 0,
    engineer: input.engineer?.trim() || "",
    start,
    end,
    days: input.days && input.days > 0 ? Number(input.days) : calcDays(start, end),
    percentDone: Math.min(100, Math.max(0, Number(input.percentDone) || 0)),
    workDone,
    workRemaining,
    workUpdatedAt: workChanged
      ? stamp
      : previous?.workUpdatedAt || input.workUpdatedAt || stamp,
    createdAt: previous?.createdAt || input.createdAt || stamp,
    updatedAt: stamp,
  };
}

export function hasWorkDetails(task: Task) {
  return (
    (task.workDone && task.workDone.length > 0) ||
    (task.workRemaining && task.workRemaining.length > 0)
  );
}

export function taskActivityAt(task: Task) {
  return task.updatedAt || task.workUpdatedAt || task.createdAt || null;
}
