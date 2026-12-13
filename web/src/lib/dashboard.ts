import { todayISO } from "./dates";
import type { Project } from "./platform-types";
import type { Workplan } from "./types";

export function projectSummary(
  project: Project,
  workplan: Workplan,
  today = todayISO()
) {
  const total = workplan.tasks.length;
  const done = workplan.tasks.filter((t) => t.percentDone >= 100).length;
  const paused = workplan.tasks.filter(
    (t) => t.paused && t.percentDone < 100
  ).length;
  const overdue = workplan.tasks.filter(
    (t) =>
      t.percentDone < 100 &&
      !t.paused &&
      Boolean(t.end) &&
      t.end < today
  ).length;
  const inProgress = workplan.tasks.filter(
    (t) =>
      t.percentDone < 100 &&
      !t.paused &&
      (t.percentDone > 0 ||
        (t.workDone?.length || 0) > 0 ||
        (t.start && t.start <= today))
  ).length;
  const overall =
    total === 0
      ? 0
      : Math.round(
          workplan.tasks.reduce((sum, t) => sum + t.percentDone, 0) / total
        );

  let lastUpdated: string | null = workplan.tasks
    .flatMap((t) => [
      t.workUpdatedAt,
      t.updatedAt,
      ...(t.workDone || []).map((i) => i.at),
      ...(t.workRemaining || []).map((i) => i.at),
    ])
    .filter(Boolean)
    .sort(
      (a, b) =>
        new Date(b as string).getTime() - new Date(a as string).getTime()
    )[0] as string | null;

  if (!lastUpdated) lastUpdated = project.updatedAt || project.createdAt;

  return {
    total,
    done,
    paused,
    overdue,
    inProgress,
    overall,
    running: total - done,
    lastUpdated,
  };
}

export type ProjectSummary = ReturnType<typeof projectSummary>;

export type DashboardKpis = {
  projects: number;
  tasks: number;
  done: number;
  running: number;
  paused: number;
  overdue: number;
  inProgress: number;
  overall: number;
};

export function dashboardKpis(summaries: ProjectSummary[]): DashboardKpis {
  const tasks = summaries.reduce((sum, s) => sum + s.total, 0);
  const done = summaries.reduce((sum, s) => sum + s.done, 0);
  const paused = summaries.reduce((sum, s) => sum + s.paused, 0);
  const overdue = summaries.reduce((sum, s) => sum + s.overdue, 0);
  const inProgress = summaries.reduce((sum, s) => sum + s.inProgress, 0);
  const running = summaries.reduce((sum, s) => sum + s.running, 0);
  const overall =
    tasks === 0
      ? 0
      : Math.round(
          summaries.reduce((sum, s) => sum + s.overall * s.total, 0) / tasks
        );

  return {
    projects: summaries.length,
    tasks,
    done,
    running,
    paused,
    overdue,
    inProgress,
    overall,
  };
}
