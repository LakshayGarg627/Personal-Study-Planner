import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { useSettings } from "../contexts/SettingsContext";
import { getWeekStart } from "../utils/weekStart";
import { getPlannerBlocks, getWeeklyTasks } from "../api/planner";
import { getQuestions, getReviewQueue } from "../api/questions";

function dateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function formatTime(value) {
  return new Date(value).toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });
}

function reviewCounts(reviews) {
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const tomorrowStart = new Date(todayStart);
  tomorrowStart.setDate(tomorrowStart.getDate() + 1);

  return reviews.reduce(
    (counts, question) => {
      const reviewDate = new Date(question.next_review_at);

      if (reviewDate < todayStart) {
        counts.overdue += 1;
      } else if (reviewDate < tomorrowStart) {
        counts.today += 1;
      } else {
        counts.upcoming += 1;
      }

      return counts;
    },
    { overdue: 0, today: 0, upcoming: 0 },
  );
}

export default function DashboardPage({ user }) {
  const { settings } = useSettings();
  const [blocks, setBlocks] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [completedReviewsToday, setCompletedReviewsToday] = useState(0);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadDashboard() {
      setLoading(true);

      try {
        const weekStart = getWeekStart(new Date(), settings.week_start_day);
        const weekStartDate = dateKey(weekStart);
        const plannerWeekStart = `${weekStartDate}T00:00:00Z`;

        const [plannerBlocks, weeklyTasks, dsaQuestions, reviewQueue] =
          await Promise.all([
            getPlannerBlocks(plannerWeekStart),
            getWeeklyTasks(weekStartDate),
            getQuestions(),
            getReviewQueue(),
          ]);

        setBlocks(plannerBlocks);
        setTasks(weeklyTasks);
        setQuestions(dsaQuestions);
        setReviews(reviewQueue.questions);
        setCompletedReviewsToday(reviewQueue.completed_today);
        setError("");
      } catch (err) {
        setError(err.message || "Could not load the dashboard.");
      } finally {
        setLoading(false);
      }
    }

    loadDashboard();
  }, [settings.week_start_day]);

  const todayBlocks = useMemo(() => {
    const today = dateKey(new Date());

    return blocks
      .filter((block) => dateKey(new Date(block.starts_at)) === today)
      .sort(
        (first, second) =>
          new Date(first.starts_at) - new Date(second.starts_at),
      );
  }, [blocks]);

  const questionCounts = useMemo(
    () => ({
      done: questions.filter((question) => question.status === "done").length,
      pending: questions.filter((question) => question.status === "pending")
        .length,
      toReview: questions.filter((question) => question.status === "to review")
        .length,
      skipped: questions.filter((question) => question.status === "skipped")
        .length,
    }),
    [questions],
  );

  const reviewSummary = useMemo(() => reviewCounts(reviews), [reviews]);

  const completedTasks = tasks.filter((task) => task.is_completed).length;
  const remainingTasks = tasks.length - completedTasks;
  const taskProgress =
    tasks.length === 0 ? 0 : Math.round((completedTasks / tasks.length) * 100);

  const firstName = user?.first_name?.trim();

  if (loading) {
    return (
      <div className="rounded-2xl bg-white p-8 text-center text-slate-500 shadow-sm ring-1 ring-slate-200">
        Loading your dashboard...
      </div>
    );
  }

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-indigo-600">
            Overview
          </p>
          <h1 className="mt-1 text-3xl font-bold">
            {firstName ? `Welcome back, ${firstName}` : "Your dashboard"}
          </h1>
          <p className="mt-2 text-slate-600">
            Your schedule, tasks, DSA practice, and reviews for today.
          </p>
        </div>

        <p className="text-sm text-slate-500">
          {new Date().toLocaleDateString(undefined, {
            weekday: "long",
            month: "long",
            day: "numeric",
          })}
        </p>
      </header>

      {error && (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>
      )}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          label="Study blocks today"
          value={todayBlocks.length}
          detail="On your timetable"
        />
        <SummaryCard
          label="Weekly tasks remaining"
          value={remainingTasks}
          detail={`${completedTasks} of ${tasks.length} completed`}
        />
        <SummaryCard
          label="DSA questions done"
          value={questionCounts.done}
          detail={`${questionCounts.pending} pending`}
        />
        <SummaryCard
          label="Reviews due"
          value={reviewSummary.overdue + reviewSummary.today}
          detail={`${reviewSummary.overdue} overdue · ${reviewSummary.today} due today`}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <section className="space-y-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">Today’s timetable</h2>
              <p className="text-sm text-slate-500">
                Your scheduled study blocks
              </p>
            </div>
            <Link
              to="/planner"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold hover:bg-slate-50"
            >
              Open timetable
            </Link>
          </div>

          {todayBlocks.length === 0 ? (
            <p className="rounded-lg bg-slate-50 p-5 text-sm text-slate-500">
              No study blocks scheduled for today.
            </p>
          ) : (
            <ul className="space-y-2">
              {todayBlocks.map((block) => (
                <li
                  key={block.id}
                  className="flex items-start justify-between gap-4 rounded-xl border border-slate-200 p-3"
                >
                  <div>
                    <p className="font-semibold">{block.title}</p>
                    <p className="mt-1 text-sm text-slate-500">
                      {formatTime(block.starts_at)} –{" "}
                      {formatTime(block.ends_at)}
                      {block.category ? ` · ${block.category}` : ""}
                    </p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium capitalize text-slate-700">
                    {block.status}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="space-y-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">Weekly tasks</h2>
              <p className="text-sm text-slate-500">
                {completedTasks} of {tasks.length} completed this week
              </p>
            </div>
            <Link
              to="/planner/tasks"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold hover:bg-slate-50"
            >
              View tasks
            </Link>
          </div>

          <div>
            <div className="mb-2 flex justify-between text-sm">
              <span className="text-slate-600">Weekly progress</span>
              <span className="font-medium">{taskProgress}%</span>
            </div>
            <div
              className="h-2 overflow-hidden rounded-full bg-slate-100"
              role="progressbar"
              aria-label="Weekly task completion"
              aria-valuenow={taskProgress}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="h-full rounded-full bg-indigo-600 transition-all"
                style={{ width: `${taskProgress}%` }}
              />
            </div>
          </div>

          {tasks.length === 0 ? (
            <p className="rounded-lg bg-slate-50 p-5 text-sm text-slate-500">
              You haven’t added tasks for this week yet.
            </p>
          ) : remainingTasks === 0 ? (
            <p className="rounded-lg bg-emerald-50 p-4 text-sm text-emerald-800">
              All weekly tasks are complete.
            </p>
          ) : (
            <ul className="space-y-2">
              {tasks
                .filter((task) => !task.is_completed)
                .slice(0, 4)
                .map((task) => (
                  <li
                    key={task.id}
                    className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  >
                    {task.title}
                  </li>
                ))}
            </ul>
          )}
        </section>

        <section className="space-y-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">DSA progress</h2>
              <p className="text-sm text-slate-500">
                {questions.length} questions tracked
              </p>
            </div>
            <Link
              to="/questions"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold hover:bg-slate-50"
            >
              Open questions
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <StatusCount
              label="Done"
              value={questionCounts.done}
              color="green"
            />
            <StatusCount
              label="Pending"
              value={questionCounts.pending}
              color="slate"
            />
            <StatusCount
              label="To review"
              value={questionCounts.toReview}
              color="amber"
            />
            <StatusCount
              label="Skipped"
              value={questionCounts.skipped}
              color="rose"
            />
          </div>
        </section>

        <section className="space-y-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">Review queue</h2>
              <p className="text-sm text-slate-500">
                {reviewSummary.upcoming} upcoming · {completedReviewsToday}{" "}
                completed today
              </p>
            </div>
            <Link
              to="/reviews"
              className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Open reviews
            </Link>
          </div>

          {reviews.length === 0 ? (
            <p className="rounded-lg bg-slate-50 p-5 text-sm text-slate-500">
              No reviews are scheduled. Add a next review date to a question to
              put it in the queue.
            </p>
          ) : (
            <ul className="space-y-2">
              {[...reviews]
                .sort(
                  (first, second) =>
                    new Date(first.next_review_at) -
                    new Date(second.next_review_at),
                )
                .slice(0, 4)
                .map((question) => (
                  <li
                    key={question.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 px-3 py-2"
                  >
                    <span className="min-w-0 truncate text-sm font-medium">
                      {question.title}
                    </span>
                    <span className="shrink-0 text-xs text-slate-500">
                      {new Date(question.next_review_at).toLocaleDateString()}
                    </span>
                  </li>
                ))}
            </ul>
          )}
        </section>
      </div>

      <section className="rounded-2xl bg-indigo-950 p-5 text-white">
        <h2 className="text-lg font-semibold">Quick actions</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link
            to="/planner"
            className="rounded-lg bg-white px-3 py-2 text-sm font-semibold text-indigo-950 hover:bg-indigo-50"
          >
            Plan a study block
          </Link>
          <Link
            to="/questions"
            className="rounded-lg bg-white/10 px-3 py-2 text-sm font-semibold text-white hover:bg-white/20"
          >
            Manage DSA questions
          </Link>
          <Link
            to="/planner/tasks"
            className="rounded-lg bg-white/10 px-3 py-2 text-sm font-semibold text-white hover:bg-white/20"
          >
            Open weekly tasks
          </Link>
        </div>
      </section>
    </section>
  );
}

function SummaryCard({ label, value, detail }) {
  return (
    <article className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-1 text-3xl font-bold">{value}</p>
      <p className="mt-1 text-xs text-slate-500">{detail}</p>
    </article>
  );
}

function StatusCount({ label, value, color }) {
  const colors = {
    green: "bg-emerald-50 text-emerald-800",
    slate: "bg-slate-100 text-slate-700",
    amber: "bg-amber-50 text-amber-800",
    rose: "bg-rose-50 text-rose-800",
  };

  return (
    <div className={`rounded-xl p-3 ${colors[color]}`}>
      <p className="text-sm">{label}</p>
      <p className="mt-1 text-2xl font-bold">{value}</p>
    </div>
  );
}
