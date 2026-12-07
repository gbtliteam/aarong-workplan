"use client";

import { useEffect, useState } from "react";
import { hasWorkDetails } from "@/lib/task";
import type { Task } from "@/lib/types";

export function TaskProgressCell({ task }: { task: Task }) {
  const [open, setOpen] = useState(false);
  const canShowDetails = hasWorkDetails(task);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <div className="pct-cell">
        <div className="pct">
          <div className="pct-bar">
            <span style={{ width: `${task.percentDone}%` }} />
          </div>
          <em>{task.percentDone}%</em>
        </div>
        {canShowDetails && (
          <button
            type="button"
            className="details-btn"
            onClick={() => setOpen(true)}
          >
            Show details
          </button>
        )}
      </div>

      {open && (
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
                <p className="eyebrow">Work details</p>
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

            <div className="modal-meta">
              <span>{task.percentDone}% done</span>
              <span>{task.engineer || "—"}</span>
            </div>

            <div className="modal-columns">
              <section>
                <h4>Completed</h4>
                {task.workDone && task.workDone.length > 0 ? (
                  <ol>
                    {task.workDone.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ol>
                ) : (
                  <p className="empty">No completed items yet.</p>
                )}
              </section>
              <section>
                <h4>Remaining</h4>
                {task.workRemaining && task.workRemaining.length > 0 ? (
                  <ol>
                    {task.workRemaining.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ol>
                ) : (
                  <p className="empty">Nothing remaining.</p>
                )}
              </section>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
