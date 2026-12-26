import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { useSettings } from "../contexts/SettingsContext";
import { getWeekStart } from "../utils/weekStart";
import {
  applyPlannerTemplate,
  addBlockSubtask,
  copyPlannerWeek,
  createPlannerBlock,
  createPlannerTemplate,
  deleteBlockSubtask,
  deletePlannerBlock,
  getPlannerBlocks,
  getPlannerTemplates,
  updatePlannerBlock,
  updateBlockSubtask,
} from "../api/planner";

const blank = {
  title: "",
  category: "DSA",
  notes: "",
  date: "",
  start: "09:00",
  end: "10:00",
};
const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm";

function dateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
function asWeekStart(date) {
  return `${dateKey(date)}T00:00:00Z`;
}

export default function PlannerPage() {
  const { settings } = useSettings();
  const [weekStart, setWeekStart] = useState(() =>
    getWeekStart(new Date(), settings.week_start_day),
  );
  const [blocks, setBlocks] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [templateId, setTemplateId] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(blank);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [selectedBlock, setSelectedBlock] = useState(null);
  const [subtaskTitle, setSubtaskTitle] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const days = useMemo(
    () =>
      Array.from({ length: 7 }, (_, index) => {
        const date = new Date(weekStart);
        date.setDate(date.getDate() + index);
        return date;
      }),
    [weekStart],
  );

  async function load() {
    try {
      setBlocks(await getPlannerBlocks(asWeekStart(weekStart)));
      setTemplates(await getPlannerTemplates());
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }
  useEffect(() => {
    load();
  }, [weekStart]);

  useEffect(() => {
    setWeekStart(getWeekStart(new Date(), settings.week_start_day));
  }, [settings.week_start_day]);

  function openCreate(date) {
    setEditing(null);
    setForm({ ...blank, date: dateKey(date) });
    setModalOpen(true);
  }
  function openEdit(block) {
    const start = new Date(block.starts_at);
    const end = new Date(block.ends_at);
    setEditing(block.id);
    setForm({
      title: block.title,
      category: block.category || "",
      notes: block.notes || "",
      date: dateKey(start),
      start: start.toTimeString().slice(0, 5),
      end: end.toTimeString().slice(0, 5),
    });
    setModalOpen(true);
  }
  async function save(event) {
    event.preventDefault();
    setBusy(true);
    try {
      const payload = {
        title: form.title,
        category: form.category || null,
        notes: form.notes || null,
        starts_at: new Date(`${form.date}T${form.start}:00`).toISOString(),
        ends_at: new Date(`${form.date}T${form.end}:00`).toISOString(),
      };
      if (editing) await updatePlannerBlock(editing, payload);
      else await createPlannerBlock(payload);
      setModalOpen(false);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  async function markStatus(block, status) {
    await updatePlannerBlock(block.id, { status });
    await load();
  }
  async function addSubtask(blockId) {
    const title = subtaskTitle.trim();
    if (!title) return;
    try {
      const updated = await addBlockSubtask(blockId, title);
      setBlocks((current) =>
        current.map((block) => (block.id === blockId ? updated : block)),
      );
      setSelectedBlock(updated);
      setSelectedBlock(updated);
      setSubtaskTitle("");
    } catch (err) {
      setError(err.message);
    }
  }
  async function toggleSubtask(block, subtask, isCompleted) {
    try {
      const updated = await updateBlockSubtask(block.id, subtask.id, {
        is_completed: isCompleted,
      });
      setBlocks((current) =>
        current.map((item) => (item.id === block.id ? updated : item)),
      );
      setSelectedBlock(updated);
    } catch (err) {
      setError(err.message);
    }
  }
  async function removeSubtask(blockId, subtaskId) {
    try {
      const updated = await deleteBlockSubtask(blockId, subtaskId);
      setBlocks((current) =>
        current.map((block) => (block.id === blockId ? updated : block)),
      );
      setSelectedBlock(updated);
    } catch (err) {
      setError(err.message);
    }
  }
  async function saveTemplate() {
    if (!blocks.length)
      return setError("Add some time blocks before saving a template.");
    const name = window.prompt("Name this weekly template:");
    if (!name?.trim()) return;
    const templateBlocks = blocks.map((block) => {
      const date = new Date(block.starts_at);
      return {
        weekday: (date.getDay() + 6) % 7,
        title: block.title,
        category: block.category,
        notes: block.notes,
        start_time: date.toTimeString().slice(0, 8),
        end_time: new Date(block.ends_at).toTimeString().slice(0, 8),
      };
    });
    await createPlannerTemplate({ name: name.trim(), blocks: templateBlocks });
    await load();
  }
  async function applyTemplate() {
    if (!templateId) return;
    await applyPlannerTemplate(templateId, dateKey(weekStart));
    await load();
  }
  async function copyPreviousWeek() {
    const previous = new Date(weekStart);
    previous.setDate(previous.getDate() - 7);
    await copyPlannerWeek(dateKey(previous), dateKey(weekStart));
    await load();
  }

  return (
    <div className="space-y-6 print:space-y-3">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-indigo-600">
            Plan
          </p>
          <h1 className="mt-1 text-3xl font-bold">Weekly Planner</h1>
          <p className="mt-2 text-slate-600">
            Plan study blocks for your week.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 print:hidden">
          <Link
            to="/planner/tasks"
            className="rounded-lg bg-indigo-600 px-3 py-2 font-semibold text-white"
          >
            Weekly tasks
          </Link>
          <button
            onClick={() =>
              setWeekStart((date) => new Date(date.getTime() - 7 * 86400000))
            }
            className="rounded-lg border bg-white px-3 py-2"
          >
            ← Previous
          </button>
          <button
            onClick={() =>
              setWeekStart(getWeekStart(new Date(), settings.week_start_day))
            }
            className="rounded-lg border bg-white px-3 py-2"
          >
            This week
          </button>
          <button
            onClick={() =>
              setWeekStart((date) => new Date(date.getTime() + 7 * 86400000))
            }
            className="rounded-lg border bg-white px-3 py-2"
          >
            Next →
          </button>
          <button
            onClick={() => window.print()}
            className="rounded-lg border bg-white px-3 py-2"
          >
            Print
          </button>
        </div>
      </header>
      <div className="flex flex-wrap items-center gap-2 rounded-xl bg-white p-4 ring-1 ring-slate-200 print:hidden">
        <select
          className={inputClass + " w-auto min-w-48"}
          value={templateId}
          onChange={(e) => setTemplateId(e.target.value)}
        >
          <option value="">Choose a saved template</option>
          {templates.map((template) => (
            <option value={template.id} key={template.id}>
              {template.name}
            </option>
          ))}
        </select>
        <button
          onClick={applyTemplate}
          disabled={!templateId}
          className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
        >
          Apply template
        </button>
        <button
          onClick={saveTemplate}
          className="rounded-lg border px-3 py-2 text-sm font-semibold"
        >
          Save this week as template
        </button>
        <button
          onClick={copyPreviousWeek}
          className="rounded-lg border px-3 py-2 text-sm font-semibold"
        >
          Copy previous week
        </button>
      </div>
      {error && (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>
      )}
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-7">
        {days.map((day) => {
          const dayBlocks = blocks.filter(
            (block) => dateKey(new Date(block.starts_at)) === dateKey(day),
          );
          return (
            <section
              key={dateKey(day)}
              className="min-h-48 rounded-xl bg-white p-3 shadow-sm ring-1 ring-slate-200 print:break-inside-avoid"
            >
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h2 className="font-semibold">
                    {day.toLocaleDateString(undefined, { weekday: "long" })}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {day.toLocaleDateString()}
                  </p>
                </div>
                <button
                  aria-label={`Add block on ${dateKey(day)}`}
                  onClick={() => openCreate(day)}
                  className="rounded-md bg-indigo-50 px-2 py-1 font-bold text-indigo-700 print:hidden"
                >
                  +
                </button>
              </div>
              <div className="space-y-2">
                {dayBlocks.map((block) => (
                  <article
                    key={block.id}
                    className={`rounded-lg border p-2 ${block.status === "completed" ? "border-emerald-200 bg-emerald-50" : block.status === "missed" ? "border-rose-200 bg-rose-50" : "border-slate-200 bg-slate-50"}`}
                  >
                    <p className="text-xs font-semibold text-slate-500">
                      {new Date(block.starts_at).toLocaleTimeString([], {
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                      –
                      {new Date(block.ends_at).toLocaleTimeString([], {
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                    </p>
                    <button
                      onClick={() => {
                        setSelectedBlock(block);
                        setSubtaskTitle("");
                      }}
                      className="mt-1 cursor-pointer text-left text-sm font-semibold hover:text-indigo-700"
                    >
                      {block.title}
                    </button>
                    {block.category && (
                      <p className="text-xs text-slate-500">{block.category}</p>
                    )}
                    <select
                      aria-label="Block status"
                      value={block.status}
                      onChange={(e) => markStatus(block, e.target.value)}
                      className="mt-2 w-full rounded border border-slate-300 bg-white px-1 py-1 text-xs capitalize print:hidden"
                    >
                      <option value="planned">Planned</option>
                      <option value="completed">Completed</option>
                      <option value="missed">Missed</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(block)}
                      className="mt-1 inline-flex cursor-pointer items-center rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 print:hidden"
                    >
                      Delete block
                    </button>
                  </article>
                ))}
              </div>
            </section>
          );
        })}
      </div>
      {modalOpen && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4 print:hidden">
          <form
            onSubmit={save}
            className="w-full max-w-lg space-y-4 rounded-2xl bg-white p-6 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold">
                {editing ? "Edit study block" : "Add study block"}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)}>
                ✕
              </button>
            </div>
            <label className="block text-sm font-medium">
              Activity
              <input
                required
                className={inputClass + " mt-1"}
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="DSA practice"
              />
            </label>
            <div className="grid grid-cols-3 gap-3">
              <label className="text-sm font-medium">
                Date
                <input
                  required
                  type="date"
                  className={inputClass + " mt-1"}
                  value={form.date}
                  onChange={(e) => setForm({ ...form, date: e.target.value })}
                />
              </label>
              <label className="text-sm font-medium">
                Start
                <input
                  required
                  type="time"
                  className={inputClass + " mt-1"}
                  value={form.start}
                  onChange={(e) => setForm({ ...form, start: e.target.value })}
                />
              </label>
              <label className="text-sm font-medium">
                End
                <input
                  required
                  type="time"
                  className={inputClass + " mt-1"}
                  value={form.end}
                  onChange={(e) => setForm({ ...form, end: e.target.value })}
                />
              </label>
            </div>
            <label className="block text-sm font-medium">
              Category
              <input
                className={inputClass + " mt-1"}
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                placeholder="DSA, class, break..."
              />
            </label>
            <label className="block text-sm font-medium">
              Notes
              <textarea
                className={inputClass + " mt-1"}
                rows="3"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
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
                Save block
              </button>
            </div>
          </form>
        </div>
      )}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-[60] grid place-items-center bg-slate-950/40 p-4 print:hidden"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !deleting) {
              setDeleteTarget(null);
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-block-title"
            className="w-full max-w-md space-y-5 rounded-2xl bg-white p-6 shadow-xl"
          >
            <header className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-rose-600">
                  Delete study block
                </p>
                <h2 id="delete-block-title" className="mt-1 text-xl font-bold">
                  Delete “{deleteTarget.title}”?
                </h2>
                <p className="mt-2 text-sm text-slate-600">
                  This will permanently delete the block and its subtasks.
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
                    await deletePlannerBlock(deleteTarget.id);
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
                {deleting ? "Deleting..." : "Delete block"}
              </button>
            </footer>
          </section>
        </div>
      )}
      {selectedBlock && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelectedBlock(null);
          }}
        >
          <section className="max-h-[90vh] w-full max-w-lg space-y-5 overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <header className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-indigo-600">
                  Study block
                </p>
                <h2 className="mt-1 text-xl font-bold">
                  {selectedBlock.title}
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {new Date(selectedBlock.starts_at).toLocaleString([], {
                    weekday: "long",
                    month: "short",
                    day: "numeric",
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close study block details"
                onClick={() => setSelectedBlock(null)}
                className="cursor-pointer rounded-lg px-2 py-1 text-slate-500 hover:bg-slate-100"
              >
                ✕
              </button>
            </header>
            {selectedBlock.notes && (
              <p className="whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
                {selectedBlock.notes}
              </p>
            )}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold">Subtasks</h3>
                <span className="text-sm text-slate-500">
                  {
                    (selectedBlock.subtasks || []).filter(
                      (item) => item.is_completed,
                    ).length
                  }
                  /{(selectedBlock.subtasks || []).length} completed
                </span>
              </div>
              {(selectedBlock.subtasks || []).length === 0 ? (
                <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-500">
                  No subtasks yet. Add one below.
                </p>
              ) : (
                <ul className="space-y-2">
                  {selectedBlock.subtasks.map((subtask) => (
                    <li
                      key={subtask.id}
                      className="flex items-center gap-3 rounded-lg border border-slate-200 px-3 py-2"
                    >
                      <input
                        type="checkbox"
                        checked={subtask.is_completed}
                        aria-label={`Complete subtask ${subtask.title}`}
                        onChange={(event) =>
                          toggleSubtask(
                            selectedBlock,
                            subtask,
                            event.target.checked,
                          )
                        }
                        className="cursor-pointer"
                      />
                      <span
                        className={`min-w-0 flex-1 text-sm ${subtask.is_completed ? "text-slate-400 line-through" : "text-slate-700"}`}
                      >
                        {subtask.title}
                      </span>
                      <button
                        type="button"
                        aria-label={`Delete subtask ${subtask.title}`}
                        onClick={() =>
                          removeSubtask(selectedBlock.id, subtask.id)
                        }
                        className="cursor-pointer px-1 text-sm text-rose-600"
                      >
                        Delete
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  addSubtask(selectedBlock.id);
                }}
                className="flex gap-2"
              >
                <input
                  value={subtaskTitle}
                  onChange={(event) => setSubtaskTitle(event.target.value)}
                  placeholder="Subtask title"
                  aria-label="Subtask title"
                  className={inputClass}
                />
                <button
                  disabled={!subtaskTitle.trim()}
                  className="cursor-pointer rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Add
                </button>
              </form>
            </div>
            <footer className="flex justify-end border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => {
                  const block = selectedBlock;
                  setSelectedBlock(null);
                  openEdit(block);
                }}
                className="cursor-pointer rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50"
              >
                Edit study block
              </button>
            </footer>
          </section>
        </div>
      )}
    </div>
  );
}
