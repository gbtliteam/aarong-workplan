"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import { formatDate, formatDateTime } from "@/lib/dates";
import { displayTaskName, latestEditedWorkItems } from "@/lib/task";
import type { Task, WorkItem } from "@/lib/types";

function EditItem({ item, kind }: { item: WorkItem; kind: "ok" | "pending" }) {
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

export function TaskEditsModal({
  task,
  onClose,
}: {
  task: Task;
  onClose: () => void;
}) {
  const edits = latestEditedWorkItems(task);
  const total = edits.done.length + edits.remaining.length;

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
    <div className="modal-backdrop" onClick={onClose} role="presentation">
      <div
        className="modal-card user-edit-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={`task-edits-${task.id}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <div>
            <p className="eyebrow">Row #{task.id} · Last edits</p>
            <h3 id={`task-edits-${task.id}`}>{displayTaskName(task)}</h3>
            <p className="modal-sub">
              Updated {formatDateTime(edits.at || task.workUpdatedAt)}
            </p>
          </div>
          <button type="button" className="ghost" onClick={onClose}>
            Close
          </button>
        </div>

        <div className="modal-schedule" style={{ marginTop: "1rem" }}>
          <div>
            <span>Location</span>
            <strong>{task.location}</strong>
          </div>
          <div>
            <span>Date</span>
            <strong>{formatDate(edits.at || task.workUpdatedAt)}</strong>
          </div>
          <div>
            <span>Edited items</span>
            <strong>{total || "—"}</strong>
          </div>
          <div>
            <span>% Done</span>
            <strong>{task.percentDone}%</strong>
          </div>
        </div>

        {total > 0 ? (
          <div className="modal-columns" style={{ marginTop: "1rem" }}>
            <section className="work-panel done">
              <div className="work-panel-head">
                <h4>Completed (edited)</h4>
                <em>{edits.done.length}</em>
              </div>
              {edits.done.length > 0 ? (
                <ul className="work-list">
                  {edits.done.map((item, index) => (
                    <EditItem
                      key={`${item.text}-${index}`}
                      item={item}
                      kind="ok"
                    />
                  ))}
                </ul>
              ) : (
                <p className="empty">No completed items in this update.</p>
              )}
            </section>

            <section className="work-panel todo">
              <div className="work-panel-head">
                <h4>Remaining (edited)</h4>
                <em>{edits.remaining.length}</em>
              </div>
              {edits.remaining.length > 0 ? (
                <ul className="work-list">
                  {edits.remaining.map((item, index) => (
                    <EditItem
                      key={`${item.text}-${index}`}
                      item={item}
                      kind="pending"
                    />
                  ))}
                </ul>
              ) : (
                <p className="empty">No remaining items in this update.</p>
              )}
            </section>
          </div>
        ) : (
          <p className="empty" style={{ marginTop: "1rem" }}>
            This row was updated, but no specific work-item text change is
            recorded for that time.
          </p>
        )}
      </div>
    </div>,
    document.body
  );
}
