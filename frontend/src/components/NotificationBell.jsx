import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { getPlannerBlocks } from "../api/planner";
import { getReviewQueue } from "../api/questions";
import { useSettings } from "../contexts/SettingsContext";
import { getWeekStart } from "../utils/weekStart";

function dateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function displayTime(value) {
  return new Date(value).toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });
}

function readStoredIds(storageKey) {
  try {
    return JSON.parse(localStorage.getItem(storageKey) || "{}");
  } catch {
    return {};
  }
}

export default function NotificationBell({ user }) {
  const { settings } = useSettings();
  const navigate = useNavigate();
  const location = useLocation();
  const panelRef = useRef(null);
  const storageKey = `study-planner-read-notifications:${user.id}`;

  const [notifications, setNotifications] = useState([]);
  const [readIds, setReadIds] = useState(() => readStoredIds(storageKey));
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return undefined;

    function handlePointerDown(event) {
      if (!panelRef.current?.contains(event.target)) {
        setOpen(false);
      }
    }

    function handleKeyDown(event) {
      if (event.key === "Escape") setOpen(false);
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    localStorage.setItem(storageKey, JSON.stringify(readIds));
  }, [readIds, storageKey]);

  useEffect(() => {
    let cancelled = false;

    async function loadNotifications() {
      try {
        const weekStart = getWeekStart(new Date(), settings.week_start_day);
        const plannerWeekStart = `${dateKey(weekStart)}T00:00:00Z`;

        const [reviewQueue, blocks] = await Promise.all([
          getReviewQueue(),
          getPlannerBlocks(plannerWeekStart),
        ]);

        const now = new Date();
        const result = [];

        if (settings.review_reminders_enabled) {
          reviewQueue.questions
            .filter((question) => new Date(question.next_review_at) <= now)
            .forEach((question) => {
              result.push({
                id: `review:${question.id}:${question.next_review_at}`,
                title: "Review due",
                message: question.title,
                time: question.next_review_at,
                href: "/reviews",
              });
            });
        }

        if (settings.planner_reminders_enabled) {
          const reminderLimit =
            now.getTime() + settings.planner_reminder_minutes * 60 * 1000;

          blocks
            .filter((block) => {
              const startsAt = new Date(block.starts_at).getTime();

              return (
                block.status === "planned" &&
                startsAt > now.getTime() &&
                startsAt <= reminderLimit
              );
            })
            .forEach((block) => {
              result.push({
                id: `block:${block.id}:${block.starts_at}`,
                title: "Study block coming up",
                message: `${block.title} at ${displayTime(block.starts_at)}`,
                time: block.starts_at,
                href: "/planner",
              });
            });
        }

        result.sort(
          (first, second) => new Date(first.time) - new Date(second.time),
        );

        if (!cancelled) {
          setNotifications(result);
          setError("");
        }
      } catch (err) {
        if (!cancelled) setError(err.message);
      }
    }

    loadNotifications();
    const intervalId = window.setInterval(loadNotifications, 60_000);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [
    settings.week_start_day,
    settings.review_reminders_enabled,
    settings.planner_reminders_enabled,
    settings.planner_reminder_minutes,
  ]);

  const unreadCount = notifications.filter(
    (notification) => !readIds[notification.id],
  ).length;

  function markRead(notification) {
    setReadIds((current) => ({
      ...current,
      [notification.id]: true,
    }));
    setOpen(false);
    navigate(notification.href);
  }

  function markAllRead() {
    setReadIds((current) => {
      const next = { ...current };

      notifications.forEach((notification) => {
        next[notification.id] = true;
      });

      return next;
    });
  }

  return (
    <div ref={panelRef} className="relative">
      <button
        type="button"
        aria-label={`Notifications, ${unreadCount} unread`}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="relative grid h-10 w-10 cursor-pointer place-items-center rounded-full bg-slate-100 text-slate-700 hover:bg-slate-200"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          className="h-5 w-5"
          aria-hidden="true"
        >
          <path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
          <path d="M10 21h4" />
        </svg>

        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 grid min-h-5 min-w-5 place-items-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <section className="absolute right-0 top-12 z-50 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl max-sm:-right-24">
          <header className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
            <div>
              <h2 className="font-semibold">Notifications</h2>
              <p className="text-xs text-slate-500">{unreadCount} unread</p>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllRead}
                className="cursor-pointer text-xs font-semibold text-indigo-700 hover:text-indigo-900"
              >
                Mark all read
              </button>
            )}
          </header>

          {error && (
            <p className="border-b border-red-100 bg-red-50 px-4 py-2 text-xs text-red-700">
              Could not refresh notifications.
            </p>
          )}

          {notifications.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-slate-500">
              No reminders right now.
            </p>
          ) : (
            <ul className="max-h-96 overflow-y-auto">
              {notifications.map((notification) => {
                const isRead = Boolean(readIds[notification.id]);

                return (
                  <li
                    key={notification.id}
                    className={`border-b border-slate-100 last:border-b-0 ${isRead ? "bg-white" : "bg-indigo-50/70"}`}
                  >
                    <button
                      type="button"
                      onClick={() => markRead(notification)}
                      className="block w-full cursor-pointer px-4 py-3 text-left hover:bg-slate-50"
                    >
                      <span className="flex items-start justify-between gap-3">
                        <span className="font-semibold text-slate-900">
                          {notification.title}
                        </span>
                        {!isRead && (
                          <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-indigo-600" />
                        )}
                      </span>
                      <span className="mt-1 block text-sm text-slate-700">
                        {notification.message}
                      </span>
                      <span className="mt-1 block text-xs text-slate-500">
                        {new Date(notification.time).toLocaleString()}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
