"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { formatDate } from "@/lib/dates";
import type { Task } from "@/lib/types";

export function TaskRow({ task, status }: { task: Task; status: string }) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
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
          </div>,
          document.body
        )}
    </>
  );
}
