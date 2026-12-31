"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { TaskDetailsModal } from "@/components/TaskDetailsModal";
import { TaskRow } from "@/components/TaskRow";
import { formatDate, formatDateTime, todayISO } from "@/lib/dates";
import {
  filterTasks,
  groupTasks,
  isPaused,
  runBadge,
  sortInProgressFirst,
  statusOf,
  type TaskFilter,
} from "@/lib/filters";
import {
  displayTaskName,
  latestUpdatedTask,
  latestWorkItemAt,
} from "@/lib/task";
import type { Task, Workplan } from "@/lib/types";

const FILTERS: { id: TaskFilter; label: string }[] = [
  { id: "all", label: "All Tasks" },
  { id: "running", label: "Running Tasks" },
  { id: "paused", label: "Paused" },
  { id: "completed", label: "Completed Tasks" },
];

export function WorkplanView({
  workplan,
  tempStop = false,
  tempStopReason = "",
}: {
  workplan: Workplan;
  tempStop?: boolean;
  tempStopReason?: string;
}) {
  const today = todayISO();
  const [filter, setFilter] = useState<TaskFilter>("all");
  const [detailsTask, setDetailsTask] = useState<Task | null>(null);
  const [stopModalOpen, setStopModalOpen] = useState(false);

  useEffect(() => {
    if (!stopModalOpen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setStopModalOpen(false);
    }
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [stopModalOpen]);

  const filteredTasks = useMemo(
    () => filterTasks(workplan.tasks, filter, today),
    [workplan.tasks, filter, today]
  );

  const groups = useMemo(() => {
    if (filter === "running") {
      return [{ subPhase: "Running Tasks", tasks: filteredTasks }];
    }
    if (filter === "paused") {
      return [{ subPhase: "Paused Tasks", tasks: filteredTasks }];
    }
    if (filter === "completed") {
      return [{ subPhase: "Completed Tasks", tasks: filteredTasks }];
    }

    // All Tasks: In Progress first, then other incomplete, completed last
    const incomplete = filteredTasks.filter((task) => task.percentDone < 100);
    const completed = filteredTasks.filter((task) => task.percentDone >= 100);
    const inProgress = sortInProgressFirst(
      incomplete.filter((task) => runBadge(task, today) === "in-progress"),
      today
    );
    const rest = incomplete.filter(
      (task) => runBadge(task, today) !== "in-progress"
    );
    const groupsList: { subPhase: string; tasks: Task[] }[] = [];
    if (inProgress.length > 0) {
      groupsList.push({ subPhase: "In Progress", tasks: inProgress });
    }
    groupsList.push(...groupTasks(rest));
    if (completed.length > 0) {
      groupsList.push({ subPhase: "Completed Tasks", tasks: completed });
    }
    return groupsList;
  }, [filteredTasks, filter, today]);

  const lastUpdated = latestWorkItemAt(workplan.tasks);
  const lastTask = useMemo(
    () => latestUpdatedTask(workplan.tasks),
    [workplan.tasks]
  );
  const doneCount = workplan.tasks.filter((t) => t.percentDone >= 100).length;
  const runningCount = filterTasks(workplan.tasks, "running", today).length;
  const pausedCount = workplan.tasks.filter(isPaused).length;
  const overall =
    workplan.tasks.length === 0
      ? 0
      : Math.round(
          workplan.tasks.reduce((sum, t) => sum + t.percentDone, 0) /
            workplan.tasks.length
        );

  return (
    <div className="page">
      <header className="hero">
        <div className="hero-top">
          <div className="brand">
            <img
              className="brand-logo"
              src="/genesis-logo.png"
              alt="Genesis Engineering Ltd."
              width={320}
              height={96}
            />
          </div>
          <a className="admin-link" href="/admin">
            Admin
          </a>
        </div>
        <div className="hero-divider" aria-hidden />
        <p className="eyebrow">Submitted by {workplan.submittedBy}</p>
        <div className="title-row">
          <h1>{workplan.title}</h1>
          {lastTask && lastUpdated ? (
            <button
              type="button"
              className="last-updated-text last-updated-btn"
              onClick={() => setDetailsTask(lastTask)}
              title={`Show last updated row: ${displayTaskName(lastTask)}`}
            >
              Last Updated: {formatDateTime(lastUpdated)}
            </button>
          ) : (
            <p className="last-updated-text">
              Last Updated: {formatDateTime(lastUpdated)}
            </p>
          )}
        </div>
        <p className="client">{workplan.client}</p>
        {tempStop && (
          <div className="temp-stop-banner" role="status">
            <button
              type="button"
              className="temp-stop-btn"
              onClick={() => setStopModalOpen(true)}
            >
              <span className="temp-stop-dot" aria-hidden />
              <strong>Temporary Stop</strong>
              <span className="temp-stop-hint">Click to see why</span>
            </button>
          </div>
        )}
        <div className="meta-row">
          <div>
            <span className="label">Project start</span>
            <strong>{formatDate(workplan.projectStartDate)}</strong>
          </div>
          <div>
            <span className="label">Tasks</span>
            <strong>
              {doneCount}/{workplan.tasks.length}
            </strong>
          </div>
          <div>
            <span className="label">Overall</span>
            <strong>{overall}%</strong>
          </div>
        </div>
        <div className="overall-bar" aria-hidden>
          <span style={{ width: `${overall}%` }} />
        </div>
      </header>

      <main className="content">
        <div className="filter-bar" role="tablist" aria-label="Task filters">
          {FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={filter === item.id}
              className={`filter-btn${filter === item.id ? " is-active" : ""}${item.id === "paused" ? " filter-btn-paused" : ""}`}
              onClick={() => setFilter(item.id)}
            >
              {item.label}
              <em>
                {item.id === "all"
                  ? workplan.tasks.length
                  : item.id === "running"
                    ? runningCount
                    : item.id === "paused"
                      ? pausedCount
                      : doneCount}
              </em>
            </button>
          ))}
        </div>

        {groups.map((group, index) => (
          <section
            key={`${filter}-${index}-${group.subPhase}`}
            className="phase-block"
          >
            <h2>{group.subPhase}</h2>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>SL</th>
                    <th>Task Name</th>
                    <th>Work Location</th>
                    <th>Description</th>
                    <th>Manpower</th>
                    <th>Engineer</th>
                    <th>Start</th>
                    <th>End</th>
                    <th>Days</th>
                    <th>% Done</th>
                    <th>Details</th>
                    <th>Last Updated</th>
                  </tr>
                </thead>
                <tbody>
                  {group.tasks.map((task) => (
                    <TaskRow
                      key={task.id}
                      task={task}
                      status={statusOf(task, today)}
                      badge={
                        filter === "completed"
                          ? null
                          : runBadge(task, today)
                      }
                    />
                  ))}
                </tbody>
              </table>
            </div>
            {group.tasks.length === 0 && (
              <p className="empty">No tasks in this filter.</p>
            )}
          </section>
        ))}

        {workplan.tasks.length === 0 && (
          <p className="empty">No tasks yet. Admin can add the schedule.</p>
        )}
      </main>

      <footer className="footer">
        <div className="footer-brand">
          <img
            className="footer-logo"
            src="/genesis-logo.png"
            alt="Genesis Engineering Ltd."
            width={160}
            height={48}
          />
          <span>Aarong Center workplan</span>
        </div>
        <span>Today: {formatDate(today)}</span>
      </footer>

      {detailsTask && (
        <TaskDetailsModal
          task={detailsTask}
          onClose={() => setDetailsTask(null)}
        />
      )}

      {stopModalOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="modal-backdrop"
            onClick={() => setStopModalOpen(false)}
            role="presentation"
          >
            <div
              className="modal-card user-edit-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="temp-stop-title"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="modal-head">
                <div>
                  <p className="eyebrow">Project status</p>
                  <h3 id="temp-stop-title">Temporary Stop</h3>
                  <p className="modal-sub">{workplan.title}</p>
                </div>
                <button
                  type="button"
                  className="ghost"
                  onClick={() => setStopModalOpen(false)}
                >
                  Close
                </button>
              </div>
              <div className="pause-note" style={{ marginTop: "1rem" }}>
                <div className="pause-note-head">
                  <em className="status-badge paused">Temporary Stop</em>
                  <strong>Why stopped</strong>
                </div>
                <p className="temp-stop-reason">
                  {tempStopReason ||
                    "Work on this project is temporarily stopped."}
                </p>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
