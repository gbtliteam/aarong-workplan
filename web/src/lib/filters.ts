import type { Task } from "./types";

export type TaskFilter = "all" | "running" | "completed";
export type RunBadge = "in-progress" | "upcoming" | null;

export function isCompleted(task: Task) {
  return task.percentDone >= 100;
}

export function isStarted(task: Task, today: string) {
  if (isCompleted(task)) return false;
  if (task.start && task.start <= today) return true;
  if ((task.workDone?.length || 0) > 0) return true;
  if (task.percentDone > 0) return true;
  return false;
}

export function runBadge(task: Task, today: string): RunBadge {
  if (isCompleted(task)) return null;
  if (isStarted(task, today)) return "in-progress";
  if (task.start && task.start > today) return "upcoming";
  return "in-progress";
}

export function filterTasks(tasks: Task[], filter: TaskFilter, today: string) {
  if (filter === "completed") {
    return tasks.filter(isCompleted);
  }

  if (filter === "running") {
    return tasks
      .filter((task) => !isCompleted(task))
      .slice()
      .sort((a, b) => {
        // In Progress first (date does not matter), then Upcoming by start ASC
        const aStarted = isStarted(a, today) ? 0 : 1;
        const bStarted = isStarted(b, today) ? 0 : 1;
        if (aStarted !== bStarted) return aStarted - bStarted;

        const aKey = a.start || "9999-12-31";
        const bKey = b.start || "9999-12-31";
        if (aKey !== bKey) return aKey.localeCompare(bKey);
        return a.id - b.id;
      });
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
  if (task.end && task.end < today && task.percentDone < 100) return "overdue";
  if (isStarted(task, today)) return "active";
  if (task.start && task.start > today) return "upcoming";
  return "planned";
}
