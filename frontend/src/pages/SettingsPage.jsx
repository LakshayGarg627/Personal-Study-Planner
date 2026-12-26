import { useEffect, useState } from "react";
import { updateUserSettings } from "../api/auth";
import { useSettings } from "../contexts/SettingsContext";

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
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  function updateInterval(index, value) {
    const intervals = [...form.review_intervals];
    intervals[index] = value === "" ? "" : Number(value);

    setForm({ ...form, review_intervals: intervals });
  }

  async function saveSettings(event) {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    setError("");

    try {
      const saved = await updateUserSettings({
        week_start_day: form.week_start_day,
        review_intervals: form.review_intervals.map(Number),
      });

      setSettings(saved);
      setForm(saved);
      setMessage("Settings saved.");
    } catch (err) {
      setError(err.message || "Could not save settings.");
    } finally {
      setSaving(false);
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
      <header>
        <p className="text-sm font-semibold uppercase tracking-wide text-indigo-600">
          Preferences
        </p>
        <h1 className="mt-1 text-3xl font-bold">Settings</h1>
        <p className="mt-2 text-slate-600">
          Choose how your planner weeks and review schedule work.
        </p>
      </header>

      {message && (
        <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
          {message}
        </p>
      )}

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

        <div className="flex justify-end border-t border-slate-100 pt-5">
          <button
            disabled={saving}
            className="cursor-pointer rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save settings"}
          </button>
        </div>
      </form>
    </section>
  );
}
