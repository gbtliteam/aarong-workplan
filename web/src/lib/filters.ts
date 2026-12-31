import { taskLatestStamp } from "./task";
import type { Task } from "./types";

export type TaskFilter = "all" | "running" | "paused" | "completed";
export type RunBadge = "in-progress" | "upcoming" | "paused" | null;

export function isCompleted(task: Task) {
  return task.percentDone >= 100;
}

export function isPaused(task: Task) {
  return Boolean(task.paused) && !isCompleted(task);
}

export function isStarted(task: Task, today: string) {
  if (isCompleted(task)) return false;
  if (isPaused(task)) return false;
  if (task.start && task.start <= today) return true;
  if ((task.workDone?.length || 0) > 0) return true;
  if (task.percentDone > 0) return true;
  return false;
}

export function runBadge(task: Task, today: string): RunBadge {
  if (isCompleted(task)) return null;
  if (isPaused(task)) return "paused";
  if (isStarted(task, today)) return "in-progress";
  if (task.start && task.start > today) return "upcoming";
  return "in-progress";
}

function runningRank(task: Task, today: string) {
  if (isPaused(task)) return 1;
  if (isStarted(task, today)) return 0;
  return 2;
}

function latestStampMs(task: Task) {
  const stamp = taskLatestStamp(task) || task.updatedAt || task.start || "";
  const ms = stamp ? new Date(stamp).getTime() : 0;
  return Number.isFinite(ms) ? ms : 0;
}

export function sortInProgressFirst(tasks: Task[], today: string) {
  return tasks.slice().sort((a, b) => {
    const rankDiff = runningRank(a, today) - runningRank(b, today);
    if (rankDiff !== 0) return rankDiff;

    // Newly started / recently updated in-progress tasks first
    if (runningRank(a, today) === 0) {
      const recency = latestStampMs(b) - latestStampMs(a);
      if (recency !== 0) return recency;
    }

    const aKey = a.start || "9999-12-31";
    const bKey = b.start || "9999-12-31";
    if (aKey !== bKey) return aKey.localeCompare(bKey);
    return a.id - b.id;
  });
}

export function filterTasks(tasks: Task[], filter: TaskFilter, today: string) {
  if (filter === "completed") {
    return tasks.filter(isCompleted);
  }

  if (filter === "paused") {
    return tasks.filter(isPaused).slice().sort((a, b) => {
      const aKey = a.resumeAt || a.start || "9999-12-31";
      const bKey = b.resumeAt || b.start || "9999-12-31";
      if (aKey !== bKey) return aKey.localeCompare(bKey);
      return a.id - b.id;
    });
  }

  if (filter === "running") {
    return sortInProgressFirst(
      tasks.filter((task) => !isCompleted(task)),
      today
    );
  }

  return tasks;
}

export function groupTasks(tasks: Task[]) {
  const groups: { subPhase: string; tasks: Task[] }[] = [];
  for (const task of tasks) {
    const key = task.subPhase || "General";
    const last = groups[groups.length - 1];
    if (!last || last.subPhase !== key) {
      groups.push({ subPhase: key, tasks: [task] });
    } else {
      last.tasks.push(task);
    }
  }
  return groups;
}

export function statusOf(task: Task, today: string) {
  if (isCompleted(task)) return "done";
  if (isPaused(task)) return "paused";
  if (task.end && task.end < today && task.percentDone < 100) return "overdue";
  if (isStarted(task, today)) return "active";
  if (task.start && task.start > today) return "upcoming";
  return "planned";
}
