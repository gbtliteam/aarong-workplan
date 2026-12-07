import { calcDays } from "./dates";
import type { Task, TaskInput } from "./types";

export function normalizeLines(value?: string[] | string | null): string[] {
  if (!value) return [];
  const lines = Array.isArray(value) ? value : String(value).split("\n");
  return lines
    .map((line) => line.replace(/^\s*\d+[\).\-\s]*/, "").trim())
    .filter(Boolean);
}

export function normalizeTask(input: TaskInput, id: number): Task {
  const start = input.start || "";
  const end = input.end || "";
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
    workDone: normalizeLines(input.workDone),
    workRemaining: normalizeLines(input.workRemaining),
  };
}

export function hasWorkDetails(task: Task) {
  return (
    (task.workDone && task.workDone.length > 0) ||
    (task.workRemaining && task.workRemaining.length > 0)
  );
}
