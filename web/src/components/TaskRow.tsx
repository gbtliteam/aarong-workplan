"use client";

import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
} from "react";
import { createPortal } from "react-dom";
import { TaskDetailsModal } from "@/components/TaskDetailsModal";
import { TaskEditsModal } from "@/components/TaskEditsModal";
import { formatDate } from "@/lib/dates";
import type { RunBadge } from "@/lib/filters";
import { displayTaskName, taskLatestStamp } from "@/lib/task";
import type { Task } from "@/lib/types";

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
  const [editsOpen, setEditsOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [tipPos, setTipPos] = useState<{ top: number; left: number } | null>(
    null
  );
  const pauseBadgeRef = useRef<HTMLElement>(null);
  const lastUpdated = taskLatestStamp(task);

  useEffect(() => {
    setMounted(true);
  }, []);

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

  function openEdits(e: MouseEvent | KeyboardEvent) {
    e.stopPropagation();
    e.preventDefault();
    setEditsOpen(true);
  }

  const pauseTooltip = [
    task.pauseReason ? `Why: ${task.pauseReason}` : "Temporarily paused",
    task.resumeAt ? `Resume from: ${formatDate(task.resumeAt)}` : null,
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
        aria-label={`Show details for ${displayTaskName(task)}`}
      >
        <td data-label="SL">{task.id}</td>
        <td data-label="Task Name">
          <div className="location-cell">
            <span>{displayTaskName(task)}</span>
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
        <td data-label="Work Location">{task.location}</td>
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
        <td className="updated-col" data-label="Last Updated">
          {lastUpdated ? (
            <button
              type="button"
              className="updated-btn"
              onClick={openEdits}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") openEdits(e);
              }}
              title="Show what was last edited"
            >
              {formatDate(lastUpdated)}
            </button>
          ) : (
            <span className="updated-empty">—</span>
          )}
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

      {open && (
        <TaskDetailsModal task={task} onClose={() => setOpen(false)} />
      )}
      {editsOpen && (
        <TaskEditsModal task={task} onClose={() => setEditsOpen(false)} />
      )}
    </>
  );
}
