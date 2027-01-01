import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { useSettings } from "../contexts/SettingsContext";
import { getWeekStart } from "../utils/weekStart";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { getPlannerBlocks, getWeeklyTasks } from "../api/planner";
import { getAllAttempts, getQuestions, getReviewQueue } from "../api/questions";

const STATUS_COLORS = {
  done: "#10b981",
  pending: "#64748b",
  "to review": "#f59e0b",
  skipped: "#f43f5e",
};

const DIFFICULTY_COLORS = {
  Easy: "#10b981",
  Medium: "#6366f1",
  Hard: "#f43f5e",
  "Not set": "#94a3b8",
};

function dateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function getWeekStarts(count, weekStartDay) {
  const currentWeek = getWeekStart(new Date(), weekStartDay);

  return Array.from({ length: count }, (_, index) => {
    const week = new Date(currentWeek);
    week.setDate(week.getDate() - (count - index - 1) * 7);
    return week;
  });
}

async function mapWithConcurrency(items, limit, mapper) {
  const results = new Array(items.length);
  let nextIndex = 0;

  async function runWorker() {
    while (nextIndex < items.length) {
      const index = nextIndex;
      nextIndex += 1;
      results[index] = await mapper(items[index], index);
    }
  }

  const workerCount = Math.min(limit, items.length);
  await Promise.all(Array.from({ length: workerCount }, () => runWorker()));

  return results;
}

function getReviewCounts(reviews) {
  const now = new Date();

  return reviews.reduce(
    (counts, question) => {
      if (new Date(question.next_review_at) <= now) {
        counts.due += 1;
      } else {
        counts.upcoming += 1;
      }

      return counts;
    },
    { due: 0, upcoming: 0 },
  );
}

function ChartCard({ title, description, children }) {
  return (
    <section className="min-w-0 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
      <h2 className="font-semibold">{title}</h2>
      {description && (
        <p className="mt-1 text-sm text-slate-500">{description}</p>
      )}
      <div className="mt-4 h-72">{children}</div>
    </section>
  );
}

function EmptyChart({
  message = "There is not enough data to show this chart yet.",
}) {
  return (
    <div className="grid h-full place-items-center rounded-xl bg-slate-50 px-5 text-center text-sm text-slate-500">
      {message}
    </div>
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

export default function ProgressPage() {
  const { settings } = useSettings();
  const [rangeWeeks, setRangeWeeks] = useState(8);
  const [questions, setQuestions] = useState([]);
  const [attempts, setAttempts] = useState([]);
  const [weeklyTasks, setWeeklyTasks] = useState([]);
  const [weeklyBlocks, setWeeklyBlocks] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [completedReviewsToday, setCompletedReviewsToday] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadProgress() {
      setLoading(true);

      try {
        const weekStarts = getWeekStarts(rangeWeeks, settings.week_start_day);

        const [questionList, reviewQueue, attemptList] = await Promise.all([
          getQuestions(),
          getReviewQueue(),
          getAllAttempts(),
        ]);

        const weekData = await mapWithConcurrency(weekStarts, 3, (week) =>
          Promise.all([
            getWeeklyTasks(dateKey(week)),
            getPlannerBlocks(`${dateKey(week)}T00:00:00Z`),
          ]),
        );

        if (cancelled) return;

        setQuestions(questionList);
        setAttempts(attemptList);
        setReviews(reviewQueue.questions);
        setCompletedReviewsToday(reviewQueue.completed_today);
        setWeeklyTasks(
          weekStarts.map((week, index) => ({
            week,
            tasks: weekData[index][0],
          })),
        );
        setWeeklyBlocks(
          weekStarts.map((week, index) => ({
            week,
            blocks: weekData[index][1],
          })),
        );
        setError("");
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Could not load progress data.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadProgress();

    return () => {
      cancelled = true;
    };
  }, [rangeWeeks, settings.week_start_day]);

  const statusData = useMemo(() => {
    const counts = questions.reduce((result, question) => {
      const status = (question.status || "pending").toLowerCase();
      result[status] = (result[status] || 0) + 1;
      return result;
    }, {});

    return ["done", "pending", "to review", "skipped"]
      .map((status) => ({
        name:
          status === "to review"
            ? "To review"
            : status[0].toUpperCase() + status.slice(1),
        value: counts[status] || 0,
        color: STATUS_COLORS[status],
      }))
      .filter((item) => item.value > 0);
  }, [questions]);

  const topicData = useMemo(() => {
    const counts = questions.reduce((result, question) => {
      const topic = question.topic?.trim() || "Not set";
      result[topic] = (result[topic] || 0) + 1;
      return result;
    }, {});

    return Object.entries(counts)
      .map(([topic, total]) => ({ topic, total }))
      .sort((first, second) => second.total - first.total)
      .slice(0, 8);
  }, [questions]);

  const difficultyData = useMemo(() => {
    const counts = questions.reduce((result, question) => {
      const difficulty = question.difficulty
        ? question.difficulty[0].toUpperCase() +
          question.difficulty.slice(1).toLowerCase()
        : "Not set";

      result[difficulty] = (result[difficulty] || 0) + 1;
      return result;
    }, {});

    return ["Easy", "Medium", "Hard", "Not set"]
      .map((difficulty) => ({
        difficulty,
        total: counts[difficulty] || 0,
      }))
      .filter((item) => item.total > 0);
  }, [questions]);

  const weeklyAttemptData = useMemo(
    () =>
      getWeekStarts(rangeWeeks, settings.week_start_day).map((week) => {
        const weekKey = dateKey(week);

        const weekAttempts = attempts.filter(
          (attempt) =>
            dateKey(
              getWeekStart(
                new Date(attempt.attempted_at),
                settings.week_start_day,
              ),
            ) === weekKey,
        );

        return {
          week: week.toLocaleDateString(undefined, {
            month: "short",
            day: "numeric",
          }),
          solved: weekAttempts.filter(
            (attempt) => attempt.outcome.toLowerCase() === "solved",
          ).length,
          reviewed: weekAttempts.filter(
            (attempt) => attempt.outcome.toLowerCase() === "reviewed",
          ).length,
        };
      }),
    [attempts, rangeWeeks, settings.week_start_day],
  );

  const taskProgressData = useMemo(
    () =>
      weeklyTasks.map(({ week, tasks }) => {
        const completed = tasks.filter((task) => task.is_completed).length;

        return {
          week: week.toLocaleDateString(undefined, {
            month: "short",
            day: "numeric",
          }),
          completion:
            tasks.length === 0
              ? 0
              : Math.round((completed / tasks.length) * 100),
          completed,
          total: tasks.length,
        };
      }),
    [weeklyTasks],
  );

  const timetableData = useMemo(
    () =>
      weeklyBlocks.map(({ week, blocks }) => ({
        week: week.toLocaleDateString(undefined, {
          month: "short",
          day: "numeric",
        }),
        planned: blocks.filter((block) => block.status === "planned").length,
        completed: blocks.filter((block) => block.status === "completed")
          .length,
        missed: blocks.filter((block) => block.status === "missed").length,
      })),
    [weeklyBlocks],
  );

  const reviewCounts = useMemo(() => getReviewCounts(reviews), [reviews]);

  const completedQuestions = questions.filter(
    (question) => question.status === "done",
  ).length;

  const completionRate =
    questions.length === 0
      ? 0
      : Math.round((completedQuestions / questions.length) * 100);

  const latestTaskWeek = weeklyTasks[weeklyTasks.length - 1]?.tasks || [];
  const completedThisWeek = latestTaskWeek.filter(
    (task) => task.is_completed,
  ).length;

  const latestBlockWeek = weeklyBlocks[weeklyBlocks.length - 1]?.blocks || [];
  const completedBlocksThisWeek = latestBlockWeek.filter(
    (block) => block.status === "completed",
  ).length;

  if (loading) {
    return (
      <div className="rounded-2xl bg-white p-8 text-center text-slate-500 shadow-sm ring-1 ring-slate-200">
        Loading progress...
      </div>
    );
  }

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-indigo-600">
            Insights
          </p>
          <h1 className="mt-1 text-3xl font-bold">Progress</h1>
          <p className="mt-2 text-slate-600">
            Track your DSA practice and study habits over time.
          </p>
        </div>

        <label className="text-sm font-medium text-slate-700">
          Chart range
          <select
            value={rangeWeeks}
            onChange={(event) => setRangeWeeks(Number(event.target.value))}
            className="ml-2 rounded-lg border border-slate-300 bg-white px-3 py-2"
          >
            <option value={4}>Last 4 weeks</option>
            <option value={8}>Last 8 weeks</option>
            <option value={12}>Last 12 weeks</option>
          </select>
        </label>
      </header>

      {error && (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>
      )}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          label="Questions tracked"
          value={questions.length}
          detail={`${completionRate}% currently marked done`}
        />
        <SummaryCard
          label="Questions done"
          value={completedQuestions}
          detail="Based on current question status"
        />
        <SummaryCard
          label="Weekly tasks"
          value={`${completedThisWeek}/${latestTaskWeek.length}`}
          detail="Completed this week"
        />
        <SummaryCard
          label="Timetable blocks"
          value={`${completedBlocksThisWeek}/${latestBlockWeek.length}`}
          detail="Completed this week"
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <ChartCard
          title="DSA activity by week"
          description="Counts recorded attempts marked Solved and Reviewed."
        >
          {weeklyAttemptData.some(
            (week) => week.solved > 0 || week.reviewed > 0,
          ) ? (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={weeklyAttemptData}
                margin={{ top: 8, right: 12 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="week" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} width={32} />
                <Tooltip />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="solved"
                  name="Solved"
                  stroke="#4f46e5"
                  strokeWidth={3}
                  dot={{ r: 3 }}
                />
                <Line
                  type="monotone"
                  dataKey="reviewed"
                  name="Reviewed"
                  stroke="#10b981"
                  strokeWidth={3}
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <EmptyChart message="Record solved or reviewed attempts to see your weekly activity." />
          )}
        </ChartCard>

        <ChartCard
          title="Question status"
          description="Current status across all tracked questions."
        >
          {statusData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={statusData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={58}
                  outerRadius={92}
                  paddingAngle={3}
                  label={({ name, value }) => `${name}: ${value}`}
                >
                  {statusData.map((item) => (
                    <Cell key={item.name} fill={item.color} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <EmptyChart message="Add DSA questions to see their status breakdown." />
          )}
        </ChartCard>

        <ChartCard
          title="Questions by topic"
          description="Your eight most practiced topics by question count."
        >
          {topicData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={topicData}
                layout="vertical"
                margin={{ top: 4, right: 16, bottom: 4, left: 12 }}
              >
                <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" allowDecimals={false} />
                <YAxis
                  type="category"
                  dataKey="topic"
                  width={110}
                  tick={{ fontSize: 12 }}
                />
                <Tooltip />
                <Bar
                  dataKey="total"
                  name="Questions"
                  fill="#6366f1"
                  radius={[0, 5, 5, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <EmptyChart message="Add topics to your questions to see this breakdown." />
          )}
        </ChartCard>

        <ChartCard
          title="Questions by difficulty"
          description="Current question count for each difficulty."
        >
          {difficultyData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={difficultyData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="difficulty" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} width={32} />
                <Tooltip />
                <Bar dataKey="total" name="Questions" radius={[5, 5, 0, 0]}>
                  {difficultyData.map((item) => (
                    <Cell
                      key={item.difficulty}
                      fill={DIFFICULTY_COLORS[item.difficulty]}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <EmptyChart message="Add questions to see the difficulty breakdown." />
          )}
        </ChartCard>

        <ChartCard
          title="Weekly task completion"
          description="Percentage of tasks completed for each week."
        >
          {taskProgressData.some((week) => week.total > 0) ? (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={taskProgressData} margin={{ top: 8, right: 12 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="week" tick={{ fontSize: 12 }} />
                <YAxis domain={[0, 100]} unit="%" width={42} />
                <Tooltip
                  formatter={(value, _name, item) => [
                    `${value}% (${item.payload.completed}/${item.payload.total})`,
                    "Completed",
                  ]}
                />
                <Line
                  type="monotone"
                  dataKey="completion"
                  name="Completion"
                  stroke="#10b981"
                  strokeWidth={3}
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <EmptyChart message="Add weekly tasks to see completion over time." />
          )}
        </ChartCard>

        <ChartCard
          title="Timetable blocks by week"
          description="See planned, completed, and missed study blocks."
        >
          {timetableData.some(
            (week) => week.planned > 0 || week.completed > 0 || week.missed > 0,
          ) ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={timetableData} margin={{ top: 8, right: 12 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="week" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} width={32} />
                <Tooltip />
                <Legend />
                <Bar
                  dataKey="planned"
                  name="Planned"
                  fill="#6366f1"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="completed"
                  name="Completed"
                  fill="#10b981"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="missed"
                  name="Missed"
                  fill="#f43f5e"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <EmptyChart message="Add timetable blocks to see weekly activity." />
          )}
        </ChartCard>
      </div>

      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-indigo-950 p-5 text-white">
        <div>
          <h2 className="text-lg font-semibold">Review activity</h2>
          <p className="mt-1 text-sm text-indigo-200">
            {reviewCounts.due} due · {reviewCounts.upcoming} upcoming ·{" "}
            {completedReviewsToday} completed today
          </p>
        </div>
        <Link
          to="/reviews"
          className="rounded-lg bg-white px-4 py-2 text-sm font-semibold text-indigo-950 hover:bg-indigo-50"
        >
          Open reviews
        </Link>
      </section>
    </section>
  );
}
