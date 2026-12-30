import { calcDays, nowISO } from "./dates";
import type { Task, TaskInput, WorkItem } from "./types";

function itemText(value: WorkItem | string) {
  return typeof value === "string" ? value : value.text;
}

function itemAt(value: WorkItem | string) {
  return typeof value === "string" ? undefined : value.at;
}

export function normalizeWorkItems(
  value?: Array<WorkItem | string> | string | null,
  previous: WorkItem[] = [],
  stamp = nowISO()
): WorkItem[] {
  if (!value) return [];
  const lines = Array.isArray(value)
    ? value.map(itemText)
    : String(value).split("\n");

  const cleaned = lines
    .map((line) => line.replace(/^\s*\d+[\).\-\s]*/, "").trim())
    .filter(Boolean);

  const prevByText = new Map<string, string>();
  for (const item of previous) {
    if (!prevByText.has(item.text)) prevByText.set(item.text, item.at);
  }

  return cleaned.map((text, index) => {
    const incoming = Array.isArray(value) ? value[index] : undefined;
    const incomingAt = incoming ? itemAt(incoming) : undefined;
    return {
      text,
      at: incomingAt || prevByText.get(text) || stamp,
    };
  });
}

export function taskLatestStamp(task: Task): string | null {
  const stamps = [
    ...(task.workDone || []).map((item) => item.at),
    ...(task.workRemaining || []).map((item) => item.at),
    task.workUpdatedAt,
  ].filter(Boolean) as string[];

  let latest: string | null = null;
  for (const stamp of stamps) {
    if (!latest || new Date(stamp) > new Date(latest)) {
      latest = stamp;
    }
  }
  return latest;
}

function sameInstant(a: string, b: string) {
  return new Date(a).getTime() === new Date(b).getTime();
}

/** Work items on this row that share the latest update timestamp. */
export function latestEditedWorkItems(task: Task): {
  at: string | null;
  done: WorkItem[];
  remaining: WorkItem[];
} {
  const at = taskLatestStamp(task);
  if (!at) return { at: null, done: [], remaining: [] };

  const done = (task.workDone || []).filter((item) => sameInstant(item.at, at));
  const remaining = (task.workRemaining || []).filter((item) =>
    sameInstant(item.at, at)
  );

  // If only row-level stamp matches (no item at that time), fall back to
  // items that share the newest item-only stamp.
  if (done.length === 0 && remaining.length === 0) {
    const itemStamps = [
      ...(task.workDone || []).map((item) => item.at),
      ...(task.workRemaining || []).map((item) => item.at),
    ].filter(Boolean) as string[];
    let newestItem: string | null = null;
    for (const stamp of itemStamps) {
      if (!newestItem || new Date(stamp) > new Date(newestItem)) {
        newestItem = stamp;
      }
    }
    if (newestItem) {
      return {
        at: newestItem,
        done: (task.workDone || []).filter((item) =>
          sameInstant(item.at, newestItem!)
        ),
        remaining: (task.workRemaining || []).filter((item) =>
          sameInstant(item.at, newestItem!)
        ),
      };
    }
  }

  return { at, done, remaining };
}

export function latestWorkItemAt(tasks: Task[]) {
  let latest: string | null = null;
  for (const task of tasks) {
    const stamp = taskLatestStamp(task);
    if (stamp && (!latest || new Date(stamp) > new Date(latest))) {
      latest = stamp;
    }
  }
  return latest;
}

/** Task row that produced the latest work update stamp. */
export function latestUpdatedTask(tasks: Task[]): Task | null {
  let best: Task | null = null;
  let bestAt: string | null = null;
  for (const task of tasks) {
    const stamp = taskLatestStamp(task);
    if (stamp && (!bestAt || new Date(stamp) > new Date(bestAt))) {
      best = task;
      bestAt = stamp;
    }
  }
  return best;
}

export function normalizeTask(
  input: TaskInput,
  id: number,
  previous?: Task
): Task {
  const start = input.start || "";
  const end = input.end || "";
  const stamp = nowISO();
  const workDone = normalizeWorkItems(
    input.workDone,
    previous?.workDone || [],
    stamp
  );
  const workRemaining = normalizeWorkItems(
    input.workRemaining,
    previous?.workRemaining || [],
    stamp
  );

  const prevDone = JSON.stringify(previous?.workDone || []);
  const prevRemaining = JSON.stringify(previous?.workRemaining || []);
  const nextDone = JSON.stringify(workDone);
  const nextRemaining = JSON.stringify(workRemaining);
  const workChanged =
    !previous || prevDone !== nextDone || prevRemaining !== nextRemaining;

  const latestItem = [...workDone, ...workRemaining]
    .map((item) => item.at)
    .sort((a, b) => new Date(b).getTime() - new Date(a).getTime())[0];

  const totalWork = workDone.length + workRemaining.length;
  const percentDone =
    totalWork > 0
      ? Math.round((workDone.length / totalWork) * 100)
      : Math.min(100, Math.max(0, Number(input.percentDone) || 0));

  const paused = Boolean(input.paused) && percentDone < 100;
  const pauseReason = paused ? input.pauseReason?.trim() || "" : "";
  const resumeAt = paused ? input.resumeAt?.trim() || "" : "";

  return {
    id,
    phase: input.phase?.trim() || "Detection System Work",
    subPhase: input.subPhase?.trim() || "",
    name: input.name?.trim() || previous?.name || "",
    location: input.location?.trim() || "",
    description: input.description?.trim() || "",
    manpower: Number(input.manpower) || 0,
    engineer: input.engineer?.trim() || "",
    start,
    end,
    days: input.days && input.days > 0 ? Number(input.days) : calcDays(start, end),
    percentDone,
    paused,
    pauseReason,
    resumeAt,
    workDone,
    workRemaining,
    workUpdatedAt: workChanged
      ? latestItem || stamp
      : previous?.workUpdatedAt || latestItem || stamp,
    createdAt: previous?.createdAt || input.createdAt || stamp,
    updatedAt: stamp,
  };
}

export function calcWorkPercent(doneCount: number, remainingCount: number) {
  const total = doneCount + remainingCount;
  if (total <= 0) return 0;
  return Math.round((doneCount / total) * 100);
}

export function displayTaskName(task: Task) {
  return task.name?.trim() || task.location || "Untitled";
}

export function hasWorkDetails(task: Task) {
  return (
    (task.workDone && task.workDone.length > 0) ||
    (task.workRemaining && task.workRemaining.length > 0)
  );
}
