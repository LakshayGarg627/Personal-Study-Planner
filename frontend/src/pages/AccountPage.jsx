import { useEffect, useState } from "react";
import { changePassword, deleteAccount } from "../api/auth";

const inputClass =
  "mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm";

export default function AccountPage({ user, onAuthenticated, onLogout }) {
  const [passwordForm, setPasswordForm] = useState({
    current_password: "",
    new_password: "",
    confirm_password: "",
  });
  const [savingPassword, setSavingPassword] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deletePhrase, setDeletePhrase] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!toast) return undefined;

    const timeoutId = window.setTimeout(() => setToast(""), 3000);
    return () => window.clearTimeout(timeoutId);
  }, [toast]);

  async function submitPasswordChange(event) {
    event.preventDefault();
    setSavingPassword(true);
    setToast("");
    setError("");

    try {
      const result = await changePassword(
        passwordForm.current_password,
        passwordForm.new_password,
        passwordForm.confirm_password,
      );

      localStorage.setItem("access_token", result.access_token);
      onAuthenticated(result.user);

      setPasswordForm({
        current_password: "",
        new_password: "",
        confirm_password: "",
      });
      setToast("Password changed successfully.");
    } catch (err) {
      setError(err.message || "Could not change your password.");
    } finally {
      setSavingPassword(false);
    }
  }

  async function confirmAccountDeletion() {
    setDeleting(true);
    setError("");

    try {
      await deleteAccount(deletePassword);
      onLogout();
    } catch (err) {
      setError(err.message || "Could not delete your account.");
      setDeleting(false);
    }
  }

  return (
    <section className="mx-auto max-w-2xl space-y-6">
      <header>
        <p className="text-sm font-semibold uppercase tracking-wide text-indigo-600">
          Profile
        </p>
        <h1 className="mt-1 text-3xl font-bold">Account</h1>
      </header>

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

      {error && !deleteOpen && (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>
      )}

      <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <dl className="space-y-5">
          <div>
            <dt className="text-sm text-slate-500">Full name</dt>
            <dd className="mt-1 font-medium">
              {user.first_name} {user.last_name}
            </dd>
          </div>
          <div>
            <dt className="text-sm text-slate-500">Email</dt>
            <dd className="mt-1 font-medium">{user.email}</dd>
          </div>
        </dl>
      </div>

      <form
        onSubmit={submitPasswordChange}
        className="space-y-4 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200"
      >
        <div>
          <h2 className="text-lg font-semibold">Change password</h2>
          <p className="mt-1 text-sm text-slate-500">
            Enter your current password and choose a new one.
          </p>
        </div>

        <label className="block text-sm font-medium">
          Current password
          <input
            required
            type="password"
            autoComplete="current-password"
            className={inputClass}
            value={passwordForm.current_password}
            onChange={(event) =>
              setPasswordForm({
                ...passwordForm,
                current_password: event.target.value,
              })
            }
          />
        </label>

        <label className="block text-sm font-medium">
          New password
          <input
            required
            minLength={8}
            maxLength={128}
            type="password"
            autoComplete="new-password"
            className={inputClass}
            value={passwordForm.new_password}
            onChange={(event) =>
              setPasswordForm({
                ...passwordForm,
                new_password: event.target.value,
              })
            }
          />
        </label>

        <label className="block text-sm font-medium">
          Confirm new password
          <input
            required
            minLength={8}
            maxLength={128}
            type="password"
            autoComplete="new-password"
            className={inputClass}
            value={passwordForm.confirm_password}
            onChange={(event) =>
              setPasswordForm({
                ...passwordForm,
                confirm_password: event.target.value,
              })
            }
          />
        </label>

        <button
          disabled={savingPassword}
          className="cursor-pointer rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          {savingPassword ? "Changing password..." : "Change password"}
        </button>
      </form>

      <section className="space-y-3 rounded-2xl border border-rose-200 bg-white p-6 shadow-sm">
        <div>
          <h2 className="text-lg font-semibold text-rose-700">Danger zone</h2>
          <p className="mt-1 text-sm text-slate-600">
            Deleting your account permanently removes your planner data.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setError("");
            setDeletePassword("");
            setDeletePhrase("");
            setDeleteOpen(true);
          }}
          className="cursor-pointer rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
        >
          Delete account
        </button>
      </section>

      {deleteOpen && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-account-title"
            className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-xl"
          >
            <div>
              <p className="text-sm font-semibold text-rose-600">
                This action is permanent
              </p>
              <h2 id="delete-account-title" className="mt-1 text-xl font-bold">
                Delete your account?
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                All your questions, attempts, planner blocks, tasks, and
                settings will be deleted.
              </p>
            </div>

            {error && (
              <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                {error}
              </p>
            )}

            <label className="block text-sm font-medium">
              Current password
              <input
                type="password"
                autoComplete="current-password"
                className={inputClass}
                value={deletePassword}
                onChange={(event) => setDeletePassword(event.target.value)}
              />
            </label>

            <label className="block text-sm font-medium">
              Type DELETE to confirm
              <input
                className={inputClass}
                value={deletePhrase}
                onChange={(event) => setDeletePhrase(event.target.value)}
              />
            </label>

            <footer className="flex justify-end gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteOpen(false)}
                className="cursor-pointer rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={
                  deleting ||
                  !deletePassword ||
                  deletePhrase.trim().toUpperCase() !== "DELETE"
                }
                onClick={confirmAccountDeletion}
                className="cursor-pointer rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {deleting ? "Deleting..." : "Permanently delete"}
              </button>
            </footer>
          </section>
        </div>
      )}
    </section>
  );
}
