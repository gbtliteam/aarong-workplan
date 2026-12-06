import { formatDate, todayISO } from "@/lib/dates";
import type { Task, Workplan } from "@/lib/types";

function groupTasks(tasks: Task[]) {
  const groups: { subPhase: string; tasks: Task[] }[] = [];
  for (const task of tasks) {
    const key = task.subPhase || "General";
    const last = groups[groups.length - 1];
    if (!last || last.subPhase !== key) {
      groups.push({ subPhase: key, tasks: [task] });
    } else {
      last.tasks.push(task);
    }
  }
  return groups;
}

function statusOf(task: Task, today: string) {
  if (task.percentDone >= 100) return "done";
  if (task.end && task.end < today && task.percentDone < 100) return "overdue";
  if (task.start && task.end && task.start <= today && today <= task.end)
    return "active";
  if (task.start && task.start > today) return "upcoming";
  return "planned";
}

export function WorkplanView({ workplan }: { workplan: Workplan }) {
  const today = todayISO();
  const groups = groupTasks(workplan.tasks);
  const doneCount = workplan.tasks.filter((t) => t.percentDone >= 100).length;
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
              src="/genesis-logo.jpg"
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
        <h1>{workplan.title}</h1>
        <p className="client">{workplan.client}</p>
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
        {groups.map((group) => (
          <section key={group.subPhase} className="phase-block">
            <h2>{group.subPhase}</h2>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>SL</th>
                    <th>Work Location</th>
                    <th>Description</th>
                    <th>Manpower</th>
                    <th>Engineer</th>
                    <th>Start</th>
                    <th>End</th>
                    <th>Days</th>
                    <th>% Done</th>
                  </tr>
                </thead>
                <tbody>
                  {group.tasks.map((task) => {
                    const status = statusOf(task, today);
                    return (
                      <tr key={task.id} data-status={status}>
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
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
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
            src="/genesis-logo.jpg"
            alt="Genesis Engineering Ltd."
            width={160}
            height={48}
          />
          <span>Aarong Center workplan</span>
        </div>
        <span>Today: {formatDate(today)}</span>
      </footer>
    </div>
  );
}
