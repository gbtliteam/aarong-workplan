"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { formatDate, formatDateTime } from "@/lib/dates";
import type { Task } from "@/lib/types";

export function TaskRow({ task, status }: { task: Task; status: string }) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  const doneCount = task.workDone?.length || 0;
  const remainingCount = task.workRemaining?.length || 0;
  const totalCount = doneCount + remainingCount;
  const ring = Math.min(100, Math.max(0, task.percentDone));

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function openDetails() {
    setOpen(true);
  }

  return (
    <>
      <tr
        data-status={status}
        className="task-row"
        onClick={openDetails}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            openDetails();
          }
        }}
        tabIndex={0}
        role="button"
        aria-label={`Show details for ${task.location}`}
      >
        <td>{task.id}</td>
        <td>{task.location}</td>
        <td>{task.description}</td>
        <td>{task.manpower || "—"}</td>
        <td>{task.engineer || "—"}</td>
        <td>{formatDate(task.start)}</td>
        <td>{formatDate(task.end)}</td>
        <td>{task.days || "—"}</td>
        <td>
          <div className="pct">
            <div className="pct-bar">
              <span style={{ width: `${task.percentDone}%` }} />
            </div>
            <em>{task.percentDone}%</em>
          </div>
        </td>
        <td className="details-col">
          <button
            type="button"
            className="details-btn"
            onClick={(e) => {
              e.stopPropagation();
              openDetails();
            }}
          >
            Show details
          </button>
        </td>
        <td className="activity-col">
          <div className="activity-stamp">
            <span>
              <em>Created</em>
              {formatDateTime(task.createdAt)}
            </span>
            <span>
              <em>Updated</em>
              {formatDateTime(task.updatedAt || task.workUpdatedAt)}
            </span>
          </div>
        </td>
      </tr>

      {mounted &&
        open &&
        createPortal(
          <div
            className="modal-backdrop"
            onClick={() => setOpen(false)}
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
                  <p className="eyebrow">Work process</p>
                  <h3 id={`task-detail-${task.id}`}>{task.location}</h3>
                  <p className="modal-sub">{task.description}</p>
                </div>
                <button
                  type="button"
                  className="ghost"
                  onClick={() => setOpen(false)}
                >
                  Close
                </button>
              </div>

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

              <div className="modal-updated-grid">
                <div className="modal-updated">
                  <span>Created</span>
                  <strong>{formatDateTime(task.createdAt)}</strong>
                </div>
                <div className="modal-updated">
                  <span>Last Updated</span>
                  <strong>
                    {formatDateTime(task.updatedAt || task.workUpdatedAt)}
                  </strong>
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
                        <li key={`${item}-${index}`}>
                          <span className="work-icon ok" aria-hidden>
                            ✓
                          </span>
                          <span>{item}</span>
                        </li>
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
                        <li key={`${item}-${index}`}>
                          <span className="work-icon pending" aria-hidden>
                            ○
                          </span>
                          <span>{item}</span>
                        </li>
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
        )}
    </>
  );
}
