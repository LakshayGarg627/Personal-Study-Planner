import { useEffect, useState } from "react";
import { useSettings } from "../contexts/SettingsContext";
import {
  downloadQuestionsExcel,
  downloadStudyPlannerBackup,
  updateUserSettings,
} from "../api/auth";

const weekDays = [
  ["monday", "Monday"],
  ["tuesday", "Tuesday"],
  ["wednesday", "Wednesday"],
  ["thursday", "Thursday"],
  ["friday", "Friday"],
  ["saturday", "Saturday"],
  ["sunday", "Sunday"],
];

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm";

export default function SettingsPage() {
  const { settings, setSettings, settingsLoaded } = useSettings();
  const [form, setForm] = useState(settings);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState("");

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  useEffect(() => {
    if (!toast) return undefined;

    const timeoutId = window.setTimeout(() => setToast(""), 3000);
    return () => window.clearTimeout(timeoutId);
  }, [toast]);

  function updateInterval(index, value) {
    const intervals = [...form.review_intervals];
    intervals[index] = value === "" ? "" : Number(value);

    setForm({ ...form, review_intervals: intervals });
  }

  async function saveSettings(event) {
    event.preventDefault();
    setSaving(true);
    setToast("");
    setError("");

    try {
      const saved = await updateUserSettings({
        week_start_day: form.week_start_day,
        theme: form.theme,
        review_intervals: form.review_intervals.map(Number),
        review_reminders_enabled: form.review_reminders_enabled,
        planner_reminders_enabled: form.planner_reminders_enabled,
        planner_reminder_minutes: Number(form.planner_reminder_minutes),
      });

      setSettings(saved);
      setForm(saved);
      setToast("Settings saved successfully.");
    } catch (err) {
      setError(err.message || "Could not save settings.");
    } finally {
      setSaving(false);
    }
  }
  async function handleExport(kind) {
    setExporting(kind);
    setError("");

    try {
      if (kind === "backup") {
        await downloadStudyPlannerBackup();
        setToast("JSON backup downloaded.");
      } else {
        await downloadQuestionsExcel();
        setToast("Excel workbook downloaded.");
      }
    } catch (err) {
      setError(err.message || "Could not export your data.");
    } finally {
      setExporting("");
    }
  }

  if (!settingsLoaded) {
    return (
      <div className="rounded-xl bg-white p-6 text-slate-500 shadow-sm ring-1 ring-slate-200">
        Loading settings...
      </div>
    );
  }

  return (
    <section className="mx-auto max-w-3xl space-y-6">
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-5 top-5 z-[80] flex items-center gap-3 rounded-xl bg-emerald-700 px-4 py-3 text-sm font-semibold text-white shadow-lg"
        >
          <span aria-hidden="true">✓</span>
          <span>{toast}</span>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => setToast("")}
            className="ml-2 cursor-pointer rounded px-1 text-white/80 hover:bg-white/10 hover:text-white"
          >
            ✕
          </button>
        </div>
      )}
      <header>
        <p className="text-sm font-semibold uppercase tracking-wide text-indigo-600">
          Preferences
        </p>
        <h1 className="mt-1 text-3xl font-bold">Settings</h1>
        <p className="mt-2 text-slate-600">
          Choose how your planner weeks and review schedule work.
        </p>
      </header>

      {error && (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>
      )}

      <form
        onSubmit={saveSettings}
        className="space-y-6 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200"
      >
        <section className="space-y-3">
          <div>
            <h2 className="text-lg font-semibold">Planner</h2>
            <p className="mt-1 text-sm text-slate-500">
              Choose the first day shown in your weekly planner.
            </p>
          </div>

          <label className="block text-sm font-medium">
            Week starts on
            <select
              className={`${inputClass} mt-1`}
              value={form.week_start_day}
              onChange={(event) =>
                setForm({ ...form, week_start_day: event.target.value })
              }
            >
              {weekDays.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </section>

        <section className="space-y-3 border-t border-slate-100 pt-5">
          <div>
            <h2 className="text-lg font-semibold">Appearance</h2>
            <p className="mt-1 text-sm text-slate-500">
              Choose the color theme used across your study planner.
            </p>
          </div>

          <label className="block text-sm font-medium">
            Color theme
            <select
              className={`${inputClass} mt-1`}
              value={form.theme || "light"}
              onChange={(event) =>
                setForm({ ...form, theme: event.target.value })
              }
            >
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
          </label>
        </section>

        <section className="space-y-3 border-t border-slate-100 pt-5">
          <div>
            <h2 className="text-lg font-semibold">Review schedule</h2>
            <p className="mt-1 text-sm text-slate-500">
              Set the days between successive completed reviews.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {form.review_intervals.map((interval, index) => (
              <label key={index} className="block text-sm font-medium">
                Review {index + 1}
                <div className="mt-1 flex items-center gap-2">
                  <input
                    required
                    min="1"
                    max="365"
                    type="number"
                    className={inputClass}
                    value={interval}
                    onChange={(event) =>
                      updateInterval(index, event.target.value)
                    }
                  />
                  <span className="shrink-0 text-sm text-slate-500">days</span>
                </div>
              </label>
            ))}
          </div>

          <p className="text-xs text-slate-500">
            Enter four unique values in increasing order. For example: 1, 3, 7,
            14.
          </p>
        </section>

        <section className="space-y-4 border-t border-slate-100 pt-5">
          <div>
            <h2 className="text-lg font-semibold">In-app reminders</h2>
            <p className="mt-1 text-sm text-slate-500">
              Choose which reminders appear in the notification bell.
            </p>
          </div>

          <label className="flex items-center gap-3 text-sm font-medium">
            <input
              type="checkbox"
              checked={form.review_reminders_enabled}
              onChange={(event) =>
                setForm({
                  ...form,
                  review_reminders_enabled: event.target.checked,
                })
              }
            />
            Remind me when a review is due
          </label>

          <label className="flex items-center gap-3 text-sm font-medium">
            <input
              type="checkbox"
              checked={form.planner_reminders_enabled}
              onChange={(event) =>
                setForm({
                  ...form,
                  planner_reminders_enabled: event.target.checked,
                })
              }
            />
            Remind me about upcoming timetable blocks
          </label>

          <label className="block text-sm font-medium">
            Show timetable reminders this many minutes before a block
            <input
              type="number"
              min="5"
              max="240"
              required
              className={`${inputClass} mt-1`}
              value={form.planner_reminder_minutes}
              onChange={(event) =>
                setForm({
                  ...form,
                  planner_reminder_minutes:
                    event.target.value === "" ? "" : Number(event.target.value),
                })
              }
            />
          </label>
        </section>

        <div className="flex justify-end border-t border-slate-100 pt-5">
          <button
            disabled={saving}
            className="cursor-pointer rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save settings"}
          </button>
        </div>
      </form>
      <section className="space-y-4 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <div>
          <h2 className="text-lg font-semibold">Export your data</h2>
          <p className="mt-1 text-sm text-slate-500">
            Download a complete JSON backup or a formatted Excel workbook of
            your DSA questions.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={Boolean(exporting)}
            onClick={() => handleExport("backup")}
            className="cursor-pointer rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {exporting === "backup"
              ? "Preparing backup..."
              : "Download JSON backup"}
          </button>

          <button
            type="button"
            disabled={Boolean(exporting)}
            onClick={() => handleExport("questions")}
            className="cursor-pointer rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {exporting === "questions"
              ? "Preparing Excel workbook..."
              : "Download questions Excel file"}
          </button>
        </div>
      </section>
    </section>
  );
}
