import { useEffect, useState } from "react";
import { Link } from "react-router";
import { useSettings } from "../contexts/SettingsContext";
import { getWeekStart } from "../utils/weekStart";
import {
  createWeeklyTask,
  deleteWeeklyTask,
  getWeeklyTasks,
  updateWeeklyTask,
} from "../api/planner";

const dateKey = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm";

export default function WeeklyTasksPage() {
  const { settings } = useSettings();
  const [week, setWeek] = useState(() =>
    getWeekStart(new Date(), settings.week_start_day),
  );
  const [tasks, setTasks] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ title: "", details: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  async function load() {
    try {
      setTasks(await getWeeklyTasks(dateKey(week)));
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    load();
  }, [week]);

  useEffect(() => {
    setWeek(getWeekStart(new Date(), settings.week_start_day));
  }, [settings.week_start_day]);

  async function saveTask(event) {
    event.preventDefault();
    setBusy(true);
    try {
      await createWeeklyTask({
        title: form.title.trim(),
        details: form.details.trim() || null,
        week_start: dateKey(week),
      });
      setModalOpen(false);
      setForm({ title: "", details: "" });
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-indigo-600">
            Plan
          </p>
          <h1 className="mt-1 text-3xl font-bold">Weekly tasks</h1>
          <p className="mt-2 text-slate-600">
            A single task list for the whole week, with details for each task.
          </p>
        </div>
        <div className="flex gap-2">
          <Link to="/planner" className="rounded-lg border bg-white px-3 py-2">
            ← Timetable
          </Link>
          <button
            onClick={() => setModalOpen(true)}
            className="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white"
          >
            + Add task
          </button>
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-2 rounded-xl bg-white p-3 ring-1 ring-slate-200">
        <button
          className="rounded border px-3 py-2"
          onClick={() =>
            setWeek((value) => new Date(value.getTime() - 7 * 86400000))
          }
        >
          ← Previous week
        </button>
        <button
          className="rounded border px-3 py-2"
          onClick={() =>
            setWeek(getWeekStart(new Date(), settings.week_start_day))
          }
        >
          This week
        </button>
        <button
          className="rounded border px-3 py-2"
          onClick={() =>
            setWeek((value) => new Date(value.getTime() + 7 * 86400000))
          }
        >
          Next week →
        </button>
        <span className="ml-auto text-sm text-slate-500">
          Week of {week.toLocaleDateString()}
        </span>
      </div>

      {error && (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>
      )}

      <section className="space-y-3 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        <h2 className="text-lg font-semibold">
          Tasks for this week{" "}
          <span className="ml-2 text-sm font-normal text-slate-500">
            {tasks.filter((task) => !task.is_completed).length} remaining
          </span>
        </h2>
        {tasks.length === 0 ? (
          <p className="rounded-xl bg-slate-50 p-8 text-center text-slate-500">
            No tasks for this week yet.
          </p>
        ) : (
          tasks.map((task) => (
            <article
              key={task.id}
              className="rounded-xl border border-slate-200 p-4"
            >
              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={task.is_completed}
                  aria-label={`Complete ${task.title}`}
                  onChange={(event) =>
                    updateWeeklyTask(task.id, {
                      is_completed: event.target.checked,
                    }).then(load)
                  }
                />
                <div className="min-w-0 flex-1">
                  <h3
                    className={`font-semibold ${task.is_completed ? "text-slate-400 line-through" : "text-slate-900"}`}
                  >
                    {task.title}
                  </h3>
                  {task.details && (
                    <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">
                      {task.details}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(task)}
                  className="cursor-pointer rounded-lg bg-rose-600 px-3 py-2 text-sm font-semibold text-white hover:bg-rose-700"
                >
                  Delete
                </button>
              </div>
            </article>
          ))
        )}
      </section>

      {deleteTarget && (
        <div
          className="fixed inset-0 z-[60] grid place-items-center bg-slate-950/40 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !deleting) {
              setDeleteTarget(null);
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-task-title"
            className="w-full max-w-md space-y-5 rounded-2xl bg-white p-6 shadow-xl"
          >
            <header className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-rose-600">
                  Delete weekly task
                </p>
                <h2 id="delete-task-title" className="mt-1 text-xl font-bold">
                  Delete “{deleteTarget.title}”?
                </h2>
                <p className="mt-2 text-sm text-slate-600">
                  This task will be permanently removed from this week.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close delete confirmation"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="cursor-pointer rounded-lg px-2 py-1 text-slate-500 hover:bg-slate-100 disabled:opacity-50"
              >
                ✕
              </button>
            </header>

            <footer className="flex justify-end gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="cursor-pointer rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={async () => {
                  setDeleting(true);
                  try {
                    await deleteWeeklyTask(deleteTarget.id);
                    setDeleteTarget(null);
                    await load();
                  } catch (err) {
                    setError(err.message);
                  } finally {
                    setDeleting(false);
                  }
                }}
                className="cursor-pointer rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {deleting ? "Deleting..." : "Delete task"}
              </button>
            </footer>
          </section>
        </div>
      )}
      {modalOpen && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4">
          <form
            onSubmit={saveTask}
            className="max-h-[90vh] w-full max-w-xl space-y-4 overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold">Add weekly task</h2>
              <button type="button" onClick={() => setModalOpen(false)}>
                ✕
              </button>
            </div>
            <p className="text-sm text-slate-500">
              This task belongs to the whole selected week.
            </p>
            <label className="block text-sm font-medium">
              Task title
              <input
                required
                className={inputClass + " mt-1"}
                value={form.title}
                onChange={(event) =>
                  setForm({ ...form, title: event.target.value })
                }
              />
            </label>
            <label className="block text-sm font-medium">
              Details
              <textarea
                rows="3"
                className={inputClass + " mt-1"}
                value={form.details}
                onChange={(event) =>
                  setForm({ ...form, details: event.target.value })
                }
                placeholder="Add context or instructions"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg border px-4 py-2"
              >
                Cancel
              </button>
              <button
                disabled={busy}
                className="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white"
              >
                {busy ? "Saving..." : "Create task"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
