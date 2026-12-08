"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { formatDate, formatDateTime } from "@/lib/dates";
import type { RunBadge } from "@/lib/filters";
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

export function TaskRow({
  task,
  status,
  badge = null,
}: {
  task: Task;
  status: string;
  badge?: RunBadge;
}) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [tipPos, setTipPos] = useState<{ top: number; left: number } | null>(
    null
  );
  const pauseBadgeRef = useRef<HTMLElement>(null);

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

  useEffect(() => {
    if (!tipPos) return;
    function hide() {
      setTipPos(null);
    }
    window.addEventListener("scroll", hide, true);
    window.addEventListener("resize", hide);
    return () => {
      window.removeEventListener("scroll", hide, true);
      window.removeEventListener("resize", hide);
    };
  }, [tipPos]);

  function openDetails() {
    setOpen(true);
  }

  const pauseTooltip = [
    task.pauseReason ? `Why: ${task.pauseReason}` : "Temporarily paused",
    task.resumeAt
      ? `Resume from: ${formatDate(task.resumeAt)}`
      : null,
  ]
    .filter(Boolean)
    .join(" · ");

  function showPauseTip() {
    const el = pauseBadgeRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const tipWidth = Math.min(300, window.innerWidth - 16);
    const left = Math.max(
      8,
      Math.min(rect.left, window.innerWidth - tipWidth - 8)
    );
    const top = Math.min(rect.bottom + 8, window.innerHeight - 8);
    setTipPos({ top, left });
  }

  function hidePauseTip() {
    setTipPos(null);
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
        <td data-label="SL">{task.id}</td>
        <td data-label="Work Location">
          <div className="location-cell">
            <span>{task.location}</span>
            {badge === "in-progress" && (
              <em className="status-badge in-progress">In Progress</em>
            )}
            {badge === "paused" && (
              <em
                ref={pauseBadgeRef}
                className="status-badge paused"
                tabIndex={0}
                aria-describedby={
                  tipPos ? `pause-tip-${task.id}` : undefined
                }
                onClick={(e) => e.stopPropagation()}
                onMouseEnter={showPauseTip}
                onMouseLeave={hidePauseTip}
                onFocus={showPauseTip}
                onBlur={hidePauseTip}
              >
                Paused
              </em>
            )}
            {badge === "upcoming" && (
              <em className="status-badge upcoming">Upcoming</em>
            )}
          </div>
        </td>
        <td data-label="Description">{task.description}</td>
        <td data-label="Manpower">{task.manpower || "—"}</td>
        <td data-label="Engineer">{task.engineer || "—"}</td>
        <td data-label="Start">{formatDate(task.start)}</td>
        <td data-label="End">{formatDate(task.end)}</td>
        <td data-label="Days">{task.days || "—"}</td>
        <td data-label="% Done">
          <div className="pct">
            <div className="pct-bar">
              <span style={{ width: `${task.percentDone}%` }} />
            </div>
            <em>{task.percentDone}%</em>
          </div>
        </td>
        <td className="details-col" data-label="Details">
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
      </tr>

      {mounted &&
        tipPos &&
        createPortal(
          <div
            id={`pause-tip-${task.id}`}
            className="pause-tip-fixed"
            role="tooltip"
            style={{ top: tipPos.top, left: tipPos.left }}
          >
            {pauseTooltip}
          </div>,
          document.body
        )}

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
                      <p>
                        {task.resumeAt
                          ? formatDate(task.resumeAt)
                          : "Not set"}
                      </p>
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
        )}
    </>
  );
}
