import { useEffect, useMemo, useState } from "react";
import {
  completeQuestionReview,
  getAttempts,
  getReviewQueue,
  postponeQuestionReview,
  skipQuestionReview,
} from "../api/questions";

const inputClass =
  "rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm";

function getTomorrowDateInputValue() {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);

  const year = tomorrow.getFullYear();
  const month = String(tomorrow.getMonth() + 1).padStart(2, "0");
  const day = String(tomorrow.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function getReviewGroup(reviewDate) {
  const dueAt = new Date(reviewDate);
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const tomorrowStart = new Date(todayStart);
  tomorrowStart.setDate(tomorrowStart.getDate() + 1);

  if (dueAt < todayStart) return "Overdue";
  if (dueAt < tomorrowStart) return "Due today";
  return "Upcoming";
}

function formatDate(value) {
  return new Date(value).toLocaleString([], {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default function ReviewsPage() {
  const [questions, setQuestions] = useState([]);
  const [completedToday, setCompletedToday] = useState(0);
  const [postponeDates, setPostponeDates] = useState({});
  const [historyQuestion, setHistoryQuestion] = useState(null);
  const [skipTarget, setSkipTarget] = useState(null);
  const [attempts, setAttempts] = useState([]);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);

  async function load() {
    try {
      const result = await getReviewQueue();
      setQuestions(result.questions);
      setCompletedToday(result.completed_today);
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const groups = useMemo(() => {
    const result = {
      Overdue: [],
      "Due today": [],
      Upcoming: [],
    };

    for (const question of questions) {
      result[getReviewGroup(question.next_review_at)].push(question);
    }

    return result;
  }, [questions]);

  async function completeReview(question) {
    setBusyId(question.id);

    try {
      await completeQuestionReview(question.id);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  async function postponeReview(question) {
    const date = postponeDates[question.id];

    if (!date) {
      setError("Choose a new review date first.");
      return;
    }

    const nextReviewAt = new Date(`${date}T09:00:00`).toISOString();
    setBusyId(question.id);

    try {
      await postponeQuestionReview(question.id, nextReviewAt);
      setPostponeDates((current) => ({
        ...current,
        [question.id]: "",
      }));
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  function skipReview(question) {
    setSkipTarget(question);
  }

  async function confirmSkipReview() {
    if (!skipTarget) return;

    const question = skipTarget;
    setBusyId(question.id);

    try {
      await skipQuestionReview(question.id);
      setSkipTarget(null);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  async function openHistory(question) {
    setHistoryQuestion(question);

    try {
      setAttempts(await getAttempts(question.id));
    } catch (err) {
      setError(err.message);
      setAttempts([]);
    }
  }

  const totalScheduled = questions.length;

  return (
    <section className="space-y-6">
      <header>
        <p className="text-sm font-semibold uppercase tracking-wide text-indigo-600">
          Revisit
        </p>
        <h1 className="mt-1 text-3xl font-bold">Reviews</h1>
        <p className="mt-2 text-slate-600">
          Review questions on schedule and keep track of your attempts.
        </p>
      </header>

      {error && (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard label="Scheduled reviews" value={totalScheduled} />
        <SummaryCard label="Overdue" value={groups.Overdue.length} />
        <SummaryCard label="Due today" value={groups["Due today"].length} />
        <SummaryCard label="Completed today" value={completedToday} />
      </div>

      {["Overdue", "Due today", "Upcoming"].map((groupName) => (
        <section
          key={groupName}
          className="space-y-3 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">{groupName}</h2>
            <span className="text-sm text-slate-500">
              {groups[groupName].length}{" "}
              {groups[groupName].length === 1 ? "question" : "questions"}
            </span>
          </div>

          {groups[groupName].length === 0 ? (
            <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-500">
              No questions in this section.
            </p>
          ) : (
            groups[groupName].map((question) => (
              <article
                key={question.id}
                className="space-y-3 rounded-xl border border-slate-200 p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold">{question.title}</h3>
                    <p className="mt-1 text-sm text-slate-500">
                      {[question.topic, question.difficulty, question.platform]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                    <p className="mt-1 text-sm text-slate-500">
                      Scheduled for {formatDate(question.next_review_at)}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {question.url && (
                      <a
                        href={question.url}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-50"
                      >
                        Open question
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => openHistory(question)}
                      className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold hover:bg-slate-50"
                    >
                      Attempt history
                    </button>
                    <button
                      type="button"
                      disabled={busyId === question.id}
                      onClick={() => completeReview(question)}
                      className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
                    >
                      Complete review
                    </button>
                    <button
                      type="button"
                      disabled={busyId === question.id}
                      onClick={() => skipReview(question)}
                      className="rounded-lg border border-rose-200 px-3 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                    >
                      Skip
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-end gap-2 border-t border-slate-100 pt-3">
                  <label className="text-sm font-medium">
                    Postpone until
                    <input
                      type="date"
                      min={getTomorrowDateInputValue()}
                      value={postponeDates[question.id] || ""}
                      onChange={(event) =>
                        setPostponeDates((current) => ({
                          ...current,
                          [question.id]: event.target.value,
                        }))
                      }
                      className={`${inputClass} mt-1 block`}
                    />
                  </label>
                  <button
                    type="button"
                    disabled={
                      busyId === question.id || !postponeDates[question.id]
                    }
                    onClick={() => postponeReview(question)}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50"
                  >
                    Postpone
                  </button>
                </div>
              </article>
            ))
          )}
        </section>
      ))}

      {skipTarget && (
        <div
          className="fixed inset-0 z-[60] grid place-items-center bg-slate-950/40 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !busyId) {
              setSkipTarget(null);
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="skip-review-title"
            className="w-full max-w-md space-y-5 rounded-2xl bg-white p-6 shadow-xl"
          >
            <header className="flex items-start justify-between gap-4">
              <div>
                <h2 id="skip-review-title" className="text-xl font-bold">
                  Skip this review?
                </h2>
                <p className="mt-2 text-sm text-slate-600">
                  “{skipTarget.title}” will be removed from your scheduled
                  review queue. You can schedule it again from the question edit
                  form.
                </p>
              </div>

              <button
                type="button"
                aria-label="Close confirmation"
                disabled={busyId === skipTarget.id}
                onClick={() => setSkipTarget(null)}
                className="cursor-pointer rounded-lg px-2 py-1 text-slate-500 hover:bg-slate-100 disabled:opacity-50"
              >
                ✕
              </button>
            </header>

            <footer className="flex justify-end gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                disabled={busyId === skipTarget.id}
                onClick={() => setSkipTarget(null)}
                className="cursor-pointer rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={busyId === skipTarget.id}
                onClick={confirmSkipReview}
                className="cursor-pointer rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {busyId === skipTarget.id ? "Skipping..." : "Skip review"}
              </button>
            </footer>
          </section>
        </div>
      )}
      {historyQuestion && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4">
          <section className="max-h-[85vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <header className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm text-slate-500">Attempt history</p>
                <h2 className="text-xl font-bold">{historyQuestion.title}</h2>
              </div>
              <button
                type="button"
                onClick={() => setHistoryQuestion(null)}
                className="rounded-lg px-2 py-1 text-slate-500 hover:bg-slate-100"
              >
                ✕
              </button>
            </header>

            {attempts.length === 0 ? (
              <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-500">
                No attempts recorded yet.
              </p>
            ) : (
              <ul className="space-y-2">
                {attempts.map((attempt) => (
                  <li
                    key={attempt.id}
                    className="rounded-lg border border-slate-200 p-3"
                  >
                    <p className="font-medium capitalize">{attempt.outcome}</p>
                    <p className="mt-1 text-sm text-slate-500">
                      {formatDate(attempt.attempted_at)}
                    </p>
                    {attempt.notes && (
                      <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">
                        {attempt.notes}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </section>
  );
}

function SummaryCard({ label, value }) {
  return (
    <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-bold">{value}</p>
    </div>
  );
}
