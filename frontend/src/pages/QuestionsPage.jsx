import { Fragment, useEffect, useMemo, useState } from "react";
import {
  addAttempt,
  createQuestion,
  bulkImportQuestions,
  deleteQuestion,
  getAttempts,
  getQuestions,
  getTopicGuides,
  saveTopicGuide as saveTopicGuideRequest,
  updateQuestion,
} from "../api/questions";

const blank = {
  title: "",
  platform: "",
  url: "",
  topic: "",
  difficulty: "",
  status: "pending",
  notes: "",
  next_review_at: "",
};
const statuses = ["pending", "done", "to review", "skipped"];
const difficultyOrder = { easy: 0, medium: 1, hard: 2 };
const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100";

function sortQuestionsByDifficulty(items) {
  return [...items].sort((first, second) => {
    const firstRank = difficultyOrder[first.difficulty?.toLowerCase()] ?? 3;
    const secondRank = difficultyOrder[second.difficulty?.toLowerCase()] ?? 3;

    if (firstRank !== secondRank) {
      return firstRank - secondRank;
    }

    return new Date(first.created_at) - new Date(second.created_at);
  });
}

function formatOptionLabel(value) {
  return value.replace(/\b\w/g, (character) => character.toUpperCase());
}

export default function QuestionsPage() {
  const [questions, setQuestions] = useState([]);
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState(null);
  const [modal, setModal] = useState(false);
  const [questionToDelete, setQuestionToDelete] = useState(null);
  const [importOpen, setImportOpen] = useState(false);
  const [pasteRows, setPasteRows] = useState("");
  const [importDifficulty, setImportDifficulty] = useState("medium");
  const [expandedTopics, setExpandedTopics] = useState({});
  const [selected, setSelected] = useState([]);
  const [selectionMode, setSelectionMode] = useState(false);
  const [reorderOpen, setReorderOpen] = useState(false);
  const [bulkStatus, setBulkStatus] = useState("done");
  const [topicOrder, setTopicOrder] = useState("alphabetical");
  const [topicNumbers, setTopicNumbers] = useState(() =>
    JSON.parse(localStorage.getItem("question-topic-order") || "{}"),
  );
  const [filters, setFilters] = useState({
    search: "",
    topic: "",
    difficulty: "",
    status_filter: "",
  });
  const [detail, setDetail] = useState(null);
  const [notesQuestion, setNotesQuestion] = useState(null);
  const [topicGuides, setTopicGuides] = useState({});
  const [topicGuideModal, setTopicGuideModal] = useState(null);
  const [topicGuideForm, setTopicGuideForm] = useState({
    how_to_spot: "",
    key_idea: "",
  });
  const [topicGuideSaving, setTopicGuideSaving] = useState(false);
  const [topicGuideError, setTopicGuideError] = useState("");
  const [attempts, setAttempts] = useState([]);
  const [attemptForm, setAttemptForm] = useState({
    outcome: "solved",
    duration_minutes: "",
    notes: "",
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function load() {
    try {
      setQuestions(await getQuestions(filters));
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }
  useEffect(() => {
    load();
  }, [
    filters.search,
    filters.topic,
    filters.difficulty,
    filters.status_filter,
  ]);

  useEffect(() => {
    let cancelled = false;

    getTopicGuides()
      .then((guides) => {
        if (!cancelled) {
          setTopicGuides(
            Object.fromEntries(guides.map((guide) => [guide.topic, guide])),
          );
        }
      })
      .catch((requestError) => {
        if (!cancelled) setError(requestError.message);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const topics = useMemo(
    () => [...new Set(questions.map((q) => q.topic).filter(Boolean))].sort(),
    [questions],
  );
  const previewRows = useMemo(
    () =>
      pasteRows
        .split(/\r?\n/)
        .filter((line) => line.trim())
        .map((line) => line.split("\t").map((cell) => cell.trim()))
        .filter((cells) => cells.length >= 2 && !/^topic$/i.test(cells[0])),
    [pasteRows],
  );
  function openAdd() {
    setEditing(null);
    setForm(blank);
    setModal(true);
  }
  function openEdit(q) {
    setEditing(q.id);
    setForm({
      ...blank,
      ...q,
      next_review_at: q.next_review_at ? q.next_review_at.slice(0, 16) : "",
    });
    setModal(true);
  }

  function openTopicGuideEditor(topic) {
    const guide = topicGuides[topic];

    setTopicGuideForm({
      how_to_spot: guide?.how_to_spot ?? "",
      key_idea: guide?.key_idea ?? "",
    });
    setTopicGuideError("");
    setTopicGuideModal({ mode: "edit", topic });
  }

  function openTopicGuideInfo(topic) {
    setTopicGuideError("");
    setTopicGuideModal({ mode: "view", topic });
  }

  async function saveTopicGuide(event) {
    event.preventDefault();
    if (!topicGuideModal) return;

    setTopicGuideSaving(true);
    setTopicGuideError("");

    try {
      const guide = await saveTopicGuideRequest({
        topic: topicGuideModal.topic,
        ...topicGuideForm,
      });

      setTopicGuides((current) => ({
        ...current,
        [guide.topic]: guide,
      }));
      setTopicGuideModal(null);
    } catch (requestError) {
      setTopicGuideError(requestError.message);
    } finally {
      setTopicGuideSaving(false);
    }
  }

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const payload = {
        ...form,
        next_review_at: form.next_review_at
          ? new Date(form.next_review_at).toISOString()
          : null,
      };
      editing
        ? await updateQuestion(editing, payload)
        : await createQuestion(payload);
      setModal(false);
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function importPasted() {
    const rows = pasteRows
      .trim()
      .split(/\r?\n/)
      .filter(Boolean)
      .map((line) => line.split("\t").map((cell) => cell.trim()))
      .filter((cells) => cells.length >= 2 && !/^topic$/i.test(cells[0]));

    if (!rows.length) {
      setError("Paste rows with Topic, Question Title, and optional Link.");
      return;
    }

    setBusy(true);
    try {
      const questions = rows.map(([topic, title, url]) => ({
        topic,
        title,
        url: url || null,
      }));
      await bulkImportQuestions(importDifficulty, questions);
      setImportOpen(false);
      setPasteRows("");
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  function toggle(id) {
    setSelected((s) =>
      s.includes(id) ? s.filter((x) => x !== id) : [...s, id],
    );
  }
  async function applyBulk() {
    await Promise.all(
      selected.map((id) => updateQuestion(id, { status: bulkStatus })),
    );
    setSelected([]);
    await load();
  }
  async function openDetail(q) {
    setDetail(q);
    setAttempts(await getAttempts(q.id));
  }
  async function saveAttempt(e) {
    e.preventDefault();
    await addAttempt(detail.id, {
      ...attemptForm,
      duration_minutes: attemptForm.duration_minutes
        ? Number(attemptForm.duration_minutes)
        : null,
    });
    setAttempts(await getAttempts(detail.id));
    setAttemptForm({ outcome: "solved", duration_minutes: "", notes: "" });
  }
  function remove(q) {
    setQuestionToDelete(q);
  }

  async function confirmDelete() {
    if (!questionToDelete) return;
    try {
      await deleteQuestion(questionToDelete.id);
      setQuestions((current) =>
        current.filter((q) => q.id !== questionToDelete.id),
      );
      setQuestionToDelete(null);
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-indigo-600">
            Practice
          </p>
          <h1 className="mt-1 text-3xl font-bold">DSA Questions</h1>
          <p className="mt-2 text-slate-600">
            Track practice, reviews, and what you learned.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setImportOpen(true)}
            className="rounded-lg bg-emerald-600 px-4 py-2.5 font-semibold text-white hover:bg-emerald-700"
          >
            Import from Excel
          </button>
          <button
            onClick={openAdd}
            className="rounded-lg bg-indigo-600 px-4 py-2.5 font-semibold text-white hover:bg-indigo-700"
          >
            + Add question
          </button>
        </div>
      </header>
      {error && (
        <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}
      <section className="grid gap-3 rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200 md:grid-cols-5">
        <input
          className={inputClass}
          placeholder="Search questions..."
          value={filters.search}
          onChange={(e) => setFilters({ ...filters, search: e.target.value })}
        />
        <select
          className={inputClass}
          value={filters.topic}
          onChange={(e) => setFilters({ ...filters, topic: e.target.value })}
        >
          <option value="">All topics</option>
          {topics.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <select
          className={inputClass}
          value={filters.difficulty}
          onChange={(e) =>
            setFilters({ ...filters, difficulty: e.target.value })
          }
        >
          <option value="">All difficulties</option>
          {["easy", "medium", "hard"].map((x) => (
            <option key={x} value={x}>
              {x[0].toUpperCase() + x.slice(1)}
            </option>
          ))}
        </select>
        <select
          className={inputClass}
          value={filters.status_filter}
          onChange={(e) =>
            setFilters({ ...filters, status_filter: e.target.value })
          }
        >
          <option value="">All Status</option>
          {statuses.map((x) => (
            <option key={x} value={x}>
              {x.replace(/\b\w/g, (c) => c.toUpperCase())}
            </option>
          ))}
        </select>
        <select
          className={inputClass}
          value={topicOrder}
          onChange={(e) => {
            setTopicOrder(e.target.value);
            if (e.target.value === "number") setReorderOpen(true);
          }}
        >
          <option value="alphabetical">Topic order: A–Z</option>
          <option value="reverse">Topic order: Z–A</option>
          <option value="most">Most questions first</option>
          <option value="fewest">Fewest questions first</option>
          <option value="number">My numbered order</option>
        </select>
      </section>
      <button
        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold"
        onClick={() => {
          setSelectionMode((value) => !value);
          setSelected([]);
        }}
      >
        {selectionMode ? "Cancel selection" : "Select questions"}
      </button>
      {selectionMode && selected.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl bg-indigo-50 p-3">
          <strong>{selected.length} selected</strong>
          <select
            className={inputClass + " w-auto"}
            value={bulkStatus}
            onChange={(e) => setBulkStatus(e.target.value)}
          >
            {statuses.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          <button
            onClick={applyBulk}
            className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white"
          >
            Apply status
          </button>
          <button
            onClick={() => setSelected([])}
            className="text-sm text-slate-600"
          >
            Clear selection
          </button>
        </div>
      )}
      <section className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[800px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="p-4">
                  <input
                    type="checkbox"
                    aria-label="Select all"
                    checked={
                      questions.length > 0 &&
                      selected.length === questions.length
                    }
                    onChange={(e) =>
                      setSelected(
                        e.target.checked ? questions.map((q) => q.id) : [],
                      )
                    }
                  />
                </th>
                <th className="p-4">Question</th>
                <th className="p-4">Topic</th>
                <th className="p-4">Difficulty</th>
                <th className="p-4">Status</th>
                <th className="p-4">Actions</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(
                questions.reduce((groups, q) => {
                  const topic = q.topic || "Uncategorized";
                  (groups[topic] ??= []).push(q);
                  return groups;
                }, {}),
              )
                .sort(([a, qa], [b, qb]) =>
                  topicOrder === "reverse"
                    ? b.localeCompare(a)
                    : topicOrder === "most"
                      ? qb.length - qa.length
                      : topicOrder === "fewest"
                        ? qa.length - qb.length
                        : topicOrder === "number"
                          ? Number(topicNumbers[a] || 999) -
                              Number(topicNumbers[b] || 999) ||
                            a.localeCompare(b)
                          : a.localeCompare(b),
                )
                .map(([topic, items]) => (
                  <Fragment key={topic}>
                    <tr className="bg-slate-50">
                      <td colSpan="6" className="px-4 py-2">
                        <div className="flex items-center justify-between gap-3">
                          <button
                            className="min-w-0 text-left font-semibold text-slate-800"
                            onClick={() =>
                              setExpandedTopics((current) => ({
                                ...current,
                                [topic]: current[topic] === false,
                              }))
                            }
                          >
                            {expandedTopics[topic] === false ? "▸" : "▾"} {topic}{" "}
                            <span className="ml-2 text-xs text-slate-500">
                              {items.length} questions
                            </span>
                          </button>
                          <div className="flex shrink-0 items-center gap-1">
                            {(topicGuides[topic]?.how_to_spot?.trim() ||
                              topicGuides[topic]?.key_idea?.trim()) && (
                              <button
                                type="button"
                                aria-label={`View guidance for ${topic}`}
                                title={`View guidance for ${topic}`}
                                onClick={() => openTopicGuideInfo(topic)}
                                className="grid h-9 w-9 place-items-center rounded-lg text-indigo-600 hover:bg-indigo-50 hover:text-indigo-800"
                              >
                                <svg
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="1.8"
                                  className="h-5 w-5"
                                  aria-hidden="true"
                                >
                                  <circle cx="12" cy="12" r="9" />
                                  <path d="M12 11v5m0-8h.01" />
                                </svg>
                              </button>
                            )}
                            <button
                              type="button"
                              aria-label={`Edit guidance for ${topic}`}
                              title={`Edit guidance for ${topic}`}
                              onClick={() => openTopicGuideEditor(topic)}
                              className="grid h-9 w-9 place-items-center rounded-lg text-slate-600 hover:bg-slate-200 hover:text-slate-900"
                            >
                              <svg
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.8"
                                className="h-5 w-5"
                                aria-hidden="true"
                              >
                                <path d="m14 5 5 5M4 20l4.2-.8L19 8.4a2.1 2.1 0 0 0-3-3L5.2 16.2 4 20Z" />
                              </svg>
                            </button>
                          </div>
                        </div>
                      </td>
                    </tr>
                    {expandedTopics[topic] !== false &&
                      sortQuestionsByDifficulty(items).map((q) => (
                        <tr
                          key={q.id}
                          className="border-t border-slate-100 hover:bg-slate-50"
                        >
                          <td className="p-4">
                            <input
                              type="checkbox"
                              checked={
                                selectionMode
                                  ? selected.includes(q.id)
                                  : q.status === "done" ||
                                    q.status === "to review"
                              }
                              onChange={() =>
                                selectionMode
                                  ? toggle(q.id)
                                  : updateQuestion(q.id, {
                                      status:
                                        q.status === "done" ||
                                        q.status === "to review"
                                          ? "pending"
                                          : "done",
                                    }).then(load)
                              }
                            />
                          </td>
                          <td className="p-4">
                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => openDetail(q)}
                                className="font-semibold text-indigo-700 hover:underline"
                              >
                                {q.title}
                              </button>
                              {q.status === "done" && (
                                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                                  Done
                                </span>
                              )}{" "}
                              {q.status === "skipped" && (
                                <span className="rounded-full bg-rose-100 px-2 py-0.5 text-xs font-semibold text-rose-700">
                                  Skipped
                                </span>
                              )}
                              {q.status === "to review" && (
                                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-700">
                                  To Review
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-slate-500">
                              {q.platform || "No platform"}
                            </div>
                          </td>
                          <td className="p-4">{q.topic || "—"}</td>
                          <td className="p-4 capitalize">
                            {q.difficulty || "—"}
                          </td>
                          <td className="p-4">
                            <select
                              className={inputClass + " w-auto capitalize"}
                              value={q.status}
                              onChange={(e) =>
                                updateQuestion(q.id, {
                                  status: e.target.value,
                                }).then(load)
                              }
                            >
                              {statuses.map((x) => (
                                <option key={x}>{x}</option>
                              ))}
                            </select>
                          </td>
                          <td className="p-4">
                            <button
                              onClick={() => setNotesQuestion(q)}
                              className="mr-2 rounded-lg bg-sky-600 px-3 py-2 font-semibold text-white hover:bg-sky-700"
                            >
                              Notes
                            </button>
                            <button
                              onClick={() => openEdit(q)}
                              className="mr-2 rounded-lg bg-amber-500 px-3 py-2 font-semibold text-white hover:bg-amber-600"
                            >
                              Edit
                            </button>
                            <button
                              onClick={() => remove(q)}
                              className="rounded-lg bg-rose-600 px-3 py-2 font-semibold text-white hover:bg-rose-700"
                            >
                              Delete
                            </button>
                            {q.url ? (
                              <a
                                href={q.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={`Open ${q.title} link`}
                                title="Open question link"
                                className="ml-2 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-sky-600 text-lg font-bold text-white hover:bg-sky-700"
                              >
                                ↗
                              </a>
                            ) : (
                              <span
                                title="No question link added"
                                className="ml-2 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-slate-200 text-lg text-slate-400"
                              >
                                ↗
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                  </Fragment>
                ))}
            </tbody>
          </table>
          {questions.length === 0 && (
            <p className="p-8 text-center text-slate-500">
              No matching questions.
            </p>
          )}
        </div>
      </section>
      {reorderOpen && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4">
          <section className="w-full max-w-lg space-y-4 rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold">Number topic order</h2>
              <button onClick={() => setReorderOpen(false)}>✕</button>
            </div>
            <p className="text-sm text-slate-600">
              Give each topic a number. Topics without a number appear afterward
              in alphabetical order.
            </p>
            <div className="max-h-80 space-y-2 overflow-y-auto">
              {topics.map((topic) => (
                <label
                  key={topic}
                  className="flex items-center justify-between gap-4 rounded-lg bg-slate-50 px-3 py-2"
                >
                  <span>{topic}</span>
                  <input
                    type="number"
                    min="1"
                    className="w-24 rounded border border-slate-300 px-2 py-1"
                    value={topicNumbers[topic] || ""}
                    onChange={(e) => {
                      const next = { ...topicNumbers, [topic]: e.target.value };
                      setTopicNumbers(next);
                      localStorage.setItem(
                        "question-topic-order",
                        JSON.stringify(next),
                      );
                    }}
                  />
                </label>
              ))}
            </div>
            <div className="flex justify-end">
              <button
                onClick={() => setReorderOpen(false)}
                className="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white"
              >
                Save order
              </button>
            </div>
          </section>
        </div>
      )}
      {importOpen && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4">
          <section className="max-h-[90vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex justify-between">
              <h2 className="text-xl font-bold">Import questions from Excel</h2>
              <button onClick={() => setImportOpen(false)}>✕</button>
            </div>
            <p className="text-sm text-slate-600">
              Copy Excel rows with columns: Topic, Question Title, Link. Paste
              below. Status is set to Pending for every imported question.
            </p>
            <label className="block text-sm font-medium">
              Difficulty for this batch
              <select
                className={inputClass + " mt-1"}
                value={importDifficulty}
                onChange={(e) => setImportDifficulty(e.target.value)}
              >
                <option>easy</option>
                <option>medium</option>
                <option>hard</option>
              </select>
            </label>
            <textarea
              className={inputClass}
              rows="8"
              placeholder="Arrays\tTwo Sum\thttps://..."
              value={pasteRows}
              onChange={(e) => setPasteRows(e.target.value)}
            />
            {previewRows.length > 0 && (
              <div className="overflow-hidden rounded-xl border border-slate-200">
                <div className="flex items-center justify-between bg-slate-50 px-4 py-2">
                  <h3 className="text-sm font-semibold text-slate-800">
                    Paste preview
                  </h3>
                  <span className="text-xs text-slate-500">
                    {previewRows.length} questions · status Pending
                  </span>
                </div>
                <div className="max-h-64 overflow-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="sticky top-0 bg-white text-xs uppercase tracking-wide text-slate-500">
                      <tr>
                        <th className="border-b px-4 py-3">Topic</th>
                        <th className="border-b px-4 py-3">Question title</th>
                        <th className="border-b px-4 py-3">Link</th>
                      </tr>
                    </thead>
                    <tbody>
                      {previewRows.map(([topic, title, link], index) => (
                        <tr
                          key={`${index}-${title}`}
                          className="odd:bg-white even:bg-slate-50"
                        >
                          <td className="border-b px-4 py-3">{topic || "—"}</td>
                          <td className="border-b px-4 py-3 font-medium">
                            {title || "Missing title"}
                          </td>
                          <td className="max-w-xs truncate border-b px-4 py-3 text-indigo-700">
                            {link || "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}{" "}
            <div className="flex justify-end gap-2">
              <button
                className="rounded-lg border px-4 py-2"
                onClick={() => setImportOpen(false)}
              >
                Cancel
              </button>
              <button
                disabled={busy}
                onClick={importPasted}
                className="rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white"
              >
                {busy ? "Importing..." : "Import questions"}
              </button>
            </div>
          </section>
        </div>
      )}{" "}
      {questionToDelete && (
        <div
          className="fixed inset-0 z-[60] grid place-items-center bg-slate-950/50 p-4"
          role="presentation"
        >
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-title"
            className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-xl"
          >
            <div>
              <h2
                id="delete-title"
                className="text-xl font-bold text-slate-900"
              >
                Delete question?
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Are you sure you want to delete “{questionToDelete.title}”? Its
                attempt history will also be deleted.
              </p>
            </div>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setQuestionToDelete(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                onClick={confirmDelete}
                className="rounded-lg bg-rose-600 px-4 py-2 font-semibold text-white hover:bg-rose-700"
              >
                Delete question
              </button>
            </div>
          </section>
        </div>
      )}
      {modal && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4"
          onMouseDown={(e) => e.target === e.currentTarget && setModal(false)}
        >
          <form
            onSubmit={save}
            className="max-h-[90vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
          >
            <div className="flex justify-between">
              <h2 className="text-xl font-bold">
                {editing ? "Edit question" : "Add question"}
              </h2>
              <button type="button" onClick={() => setModal(false)}>
                ✕
              </button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {[
                ["title", "Title *"],
                ["platform", "Platform"],
                ["topic", "Topic"],
                ["url", "Question URL"],
                ["difficulty", "Difficulty"],
              ].map(([name, label]) => (
                <label
                  key={name}
                  className="text-sm font-medium text-slate-700"
                >
                  {label}
                  {name === "difficulty" ? (
                    <select
                      className={inputClass + " mt-1"}
                      value={form.difficulty}
                      onChange={(e) =>
                        setForm({ ...form, difficulty: e.target.value })
                      }
                    >
                      <option value="">Choose</option>
                      {["easy", "medium", "hard"].map((x) => (
                        <option key={x} value={x}>
                          {formatOptionLabel(x)}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      required={name === "title"}
                      type={name === "url" ? "url" : "text"}
                      list={
                        name === "topic" ? "existing-question-topics" : undefined
                      }
                      placeholder={
                        name === "topic" ? "Type or choose a topic" : undefined
                      }
                      className={inputClass + " mt-1"}
                      value={form[name]}
                      onChange={(e) =>
                        setForm({ ...form, [name]: e.target.value })
                      }
                    />
                  )}
                </label>
              ))}
              <datalist id="existing-question-topics">
                {topics.map((topic) => (
                  <option key={topic} value={topic} />
                ))}
              </datalist>
              <label className="text-sm font-medium text-slate-700">
                Status
                <select
                  className={inputClass + " mt-1"}
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                >
                  {statuses.map((x) => (
                    <option key={x} value={x}>
                      {formatOptionLabel(x)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm font-medium text-slate-700 sm:col-span-2">
                Next review
                <input
                  type="datetime-local"
                  className={inputClass + " mt-1"}
                  value={form.next_review_at}
                  onChange={(e) =>
                    setForm({ ...form, next_review_at: e.target.value })
                  }
                />
              </label>
              <label className="text-sm font-medium text-slate-700 sm:col-span-2">
                Notes
                <textarea
                  rows="3"
                  className={inputClass + " mt-1"}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                />
              </label>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModal(false)}
                className="rounded-lg border px-4 py-2"
              >
                Cancel
              </button>
              <button
                disabled={busy}
                className="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white"
              >
                {busy ? "Saving..." : "Save question"}
              </button>
            </div>
          </form>
        </div>
      )}
      {detail && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4"
          onMouseDown={(e) => e.target === e.currentTarget && setDetail(null)}
        >
          <section className="max-h-[90vh] w-full max-w-2xl space-y-5 overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex justify-between">
              <div>
                <h2 className="text-2xl font-bold">{detail.title}</h2>
                <p className="text-slate-500">
                  {detail.topic || "No topic"} ·{" "}
                  {detail.difficulty || "No difficulty"}
                </p>
              </div>
              <button onClick={() => setDetail(null)}>✕</button>
            </div>
            <div>
              <h3 className="mb-3 font-semibold">Attempt history</h3>
              {attempts.length ? (
                attempts.map((a) => (
                  <article
                    key={a.id}
                    className="mb-2 rounded-lg bg-slate-50 p-3"
                  >
                    <div className="flex justify-between font-medium">
                      <span>{a.outcome}</span>
                      <time>{new Date(a.attempted_at).toLocaleString()}</time>
                    </div>
                    {a.duration_minutes && (
                      <p className="text-sm text-slate-500">
                        {a.duration_minutes} minutes
                      </p>
                    )}
                    {a.notes && <p className="mt-1 text-sm">{a.notes}</p>}
                  </article>
                ))
              ) : (
                <p className="text-sm text-slate-500">
                  No attempts recorded yet.
                </p>
              )}
            </div>
            <form
              onSubmit={saveAttempt}
              className="grid gap-3 rounded-xl border p-4 sm:grid-cols-3"
            >
              <h3 className="font-semibold sm:col-span-3">Record an attempt</h3>
              <select
                className={inputClass}
                value={attemptForm.outcome}
                onChange={(e) =>
                  setAttemptForm({ ...attemptForm, outcome: e.target.value })
                }
              >
                <option value="solved">Solved</option>
                <option value="struggled">Struggled</option>
                <option value="reviewed">Reviewed</option>
              </select>
              <input
                className={inputClass}
                type="number"
                min="1"
                placeholder="Minutes"
                value={attemptForm.duration_minutes}
                onChange={(e) =>
                  setAttemptForm({
                    ...attemptForm,
                    duration_minutes: e.target.value,
                  })
                }
              />
              <input
                className={inputClass}
                placeholder="Notes"
                value={attemptForm.notes}
                onChange={(e) =>
                  setAttemptForm({ ...attemptForm, notes: e.target.value })
                }
              />
              <button className="rounded-lg bg-indigo-600 px-4 py-2 text-white sm:col-span-3">
                Save attempt
              </button>
            </form>
          </section>
        </div>
      )}
      {notesQuestion && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4"
          onMouseDown={(event) =>
            event.target === event.currentTarget && setNotesQuestion(null)
          }
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="question-notes-title"
            className="max-h-[90vh] w-full max-w-xl space-y-5 overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="question-notes-title" className="text-xl font-bold">
                  Question notes
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {notesQuestion.title}
                  {notesQuestion.topic ? ` · ${notesQuestion.topic}` : ""}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close notes"
                onClick={() => setNotesQuestion(null)}
                className="rounded-lg px-2 py-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                ✕
              </button>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              {notesQuestion.notes?.trim() ? (
                <p className="whitespace-pre-wrap break-words text-sm leading-6 text-slate-700">
                  {notesQuestion.notes}
                </p>
              ) : (
                <p className="text-sm text-slate-500">
                  No notes have been added for this question.
                </p>
              )}
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setNotesQuestion(null)}
                className="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700"
              >
                Close
              </button>
            </div>
          </section>
        </div>
      )}
      {topicGuideModal && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4"
          onMouseDown={(event) =>
            event.target === event.currentTarget && setTopicGuideModal(null)
          }
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="topic-guide-title"
            className="max-h-[90vh] w-full max-w-xl space-y-5 overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="topic-guide-title" className="text-xl font-bold">
                  {topicGuideModal.mode === "edit"
                    ? "Edit topic guide"
                    : "Topic guide"}
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {topicGuideModal.topic}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close topic guide"
                onClick={() => setTopicGuideModal(null)}
                className="rounded-lg px-2 py-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                ✕
              </button>
            </div>

            {topicGuideModal.mode === "edit" ? (
              <form onSubmit={saveTopicGuide} className="space-y-4">
                <label className="block text-sm font-semibold text-slate-700">
                  How to spot this topic
                  <textarea
                    rows="4"
                    className={`${inputClass} mt-1`}
                    value={topicGuideForm.how_to_spot}
                    onChange={(event) =>
                      setTopicGuideForm((current) => ({
                        ...current,
                        how_to_spot: event.target.value,
                      }))
                    }
                    placeholder="Describe clues that help identify this topic..."
                  />
                </label>
                <label className="block text-sm font-semibold text-slate-700">
                  Key Idea
                  <textarea
                    rows="4"
                    className={`${inputClass} mt-1`}
                    value={topicGuideForm.key_idea}
                    onChange={(event) =>
                      setTopicGuideForm((current) => ({
                        ...current,
                        key_idea: event.target.value,
                      }))
                    }
                    placeholder="Write the main idea or pattern..."
                  />
                </label>
                {topicGuideError && (
                  <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                    {topicGuideError}
                  </p>
                )}
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setTopicGuideModal(null)}
                    className="rounded-lg border border-slate-300 px-4 py-2 font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={topicGuideSaving}
                    className="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700 disabled:cursor-wait disabled:opacity-60"
                  >
                    {topicGuideSaving ? "Saving..." : "Save guide"}
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-3">
                <section className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <h3 className="font-semibold">How to spot this topic</h3>
                  <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-slate-700">
                    {topicGuides[topicGuideModal.topic]?.how_to_spot?.trim() ||
                      "No details added yet."}
                  </p>
                </section>
                <section className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <h3 className="font-semibold">Key Idea</h3>
                  <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-slate-700">
                    {topicGuides[topicGuideModal.topic]?.key_idea?.trim() ||
                      "No details added yet."}
                  </p>
                </section>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setTopicGuideModal(null)}
                    className="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700"
                  >
                    Close
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
