"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import { formatDate, formatDateTime } from "@/lib/dates";
import { displayTaskName } from "@/lib/task";
import type { Task, WorkItem } from "@/lib/types";

function WorkItemRow({
  item,
  kind,
}: {
  item: WorkItem;
  kind: "ok" | "pending";
}) {
  return (
    <li>
      <span className={`work-icon ${kind}`} aria-hidden>
        {kind === "ok" ? "✓" : "○"}
      </span>
      <div className="work-item-body">
        <span className="work-item-text">{item.text}</span>
        <span className="work-item-time">{formatDateTime(item.at)}</span>
      </div>
    </li>
  );
}

export function TaskDetailsModal({
  task,
  onClose,
}: {
  task: Task;
  onClose: () => void;
}) {
  const doneCount = task.workDone?.length || 0;
  const remainingCount = task.workRemaining?.length || 0;
  const totalCount = doneCount + remainingCount;
  const ring = Math.min(100, Math.max(0, task.percentDone));

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      className="modal-backdrop"
      onClick={onClose}
      role="presentation"
    >
      <div
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby={`task-detail-${task.id}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <div>
            <p className="eyebrow">Work process · Row #{task.id}</p>
            <h3 id={`task-detail-${task.id}`}>{displayTaskName(task)}</h3>
            <p className="modal-sub">
              {task.location}
              {task.description ? ` · ${task.description}` : ""}
            </p>
          </div>
          <button type="button" className="ghost" onClick={onClose}>
            Close
          </button>
        </div>

        {task.paused && (
          <div className="pause-note" role="status">
            <div className="pause-note-head">
              <em className="status-badge paused">Paused</em>
              <strong>Work temporarily stopped</strong>
            </div>
            <div className="pause-note-grid">
              <div>
                <span>Why</span>
                <p>{task.pauseReason || "Temporarily stopped"}</p>
              </div>
              <div>
                <span>Resume from</span>
                <p>{task.resumeAt ? formatDate(task.resumeAt) : "Not set"}</p>
              </div>
            </div>
          </div>
        )}

        <div className="modal-hero">
          <div
            className="progress-ring"
            style={{
              background: `conic-gradient(#00aeef ${ring * 3.6}deg, #e5edf5 0deg)`,
            }}
            aria-hidden
          >
            <div className="progress-ring-inner">
              <strong>{task.percentDone}%</strong>
              <span>complete</span>
            </div>
          </div>

          <div className="modal-stats">
            <div className="stat-chip">
              <span className="stat-label">Completed</span>
              <strong>{doneCount}</strong>
            </div>
            <div className="stat-chip warn">
              <span className="stat-label">Remaining</span>
              <strong>{remainingCount}</strong>
            </div>
            <div className="stat-chip">
              <span className="stat-label">Total steps</span>
              <strong>{totalCount || "—"}</strong>
            </div>
            <div className="stat-chip">
              <span className="stat-label">Engineer</span>
              <strong>{task.engineer || "—"}</strong>
            </div>
          </div>
        </div>

        <div className="modal-schedule">
          <div>
            <span>Start</span>
            <strong>{formatDate(task.start)}</strong>
          </div>
          <div>
            <span>End</span>
            <strong>{formatDate(task.end)}</strong>
          </div>
          <div>
            <span>Days</span>
            <strong>{task.days || "—"}</strong>
          </div>
          <div>
            <span>Manpower</span>
            <strong>{task.manpower || "—"}</strong>
          </div>
        </div>

        <div className="modal-columns">
          <section className="work-panel done">
            <div className="work-panel-head">
              <h4>Completed</h4>
              <em>{doneCount}</em>
            </div>
            {doneCount > 0 ? (
              <ul className="work-list">
                {task.workDone!.map((item, index) => (
                  <WorkItemRow
                    key={`${item.text}-${index}`}
                    item={item}
                    kind="ok"
                  />
                ))}
              </ul>
            ) : (
              <p className="empty">No completed items yet.</p>
            )}
          </section>

          <section className="work-panel todo">
            <div className="work-panel-head">
              <h4>Remaining</h4>
              <em>{remainingCount}</em>
            </div>
            {remainingCount > 0 ? (
              <ul className="work-list">
                {task.workRemaining!.map((item, index) => (
                  <WorkItemRow
                    key={`${item.text}-${index}`}
                    item={item}
                    kind="pending"
                  />
                ))}
              </ul>
            ) : (
              <p className="empty">Nothing remaining.</p>
            )}
          </section>
        </div>
      </div>
    </div>,
    document.body
  );
}
