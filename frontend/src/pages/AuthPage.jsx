import { useState } from "react";
import { useNavigate } from "react-router";
import { signIn, signUp } from "../api/auth";

export default function AuthPage({ onAuthenticated }) {
  const [mode, setMode] = useState("login");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const isSignup = mode === "signup";

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = isSignup
        ? await signUp({
            first_name: firstName,
            last_name: lastName,
            email,
            password,
          })
        : await signIn(email, password);
      localStorage.setItem("access_token", result.access_token);
      onAuthenticated(result.user);
      navigate("/", { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-slate-100 px-4">
      <section className="w-full max-w-md rounded-2xl bg-white p-8 shadow-lg ring-1 ring-slate-200">
        <p className="text-sm font-semibold uppercase tracking-wide text-indigo-600">
          Personal Study Planner
        </p>
        <h1 className="mt-2 text-2xl font-bold">
          {isSignup ? "Create your account" : "Welcome back"}
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Your questions and study plan stay attached to your account.
        </p>
        {error && (
          <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}
        <form onSubmit={submit} className="mt-6 space-y-4">
          {isSignup && (
            <div className="grid grid-cols-2 gap-3">
              <label className="text-sm font-medium">
                First name
                <input
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                  autoComplete="given-name"
                  required
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                />
              </label>
              <label className="text-sm font-medium">
                Last name
                <input
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                  autoComplete="family-name"
                  required
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                />
              </label>
            </div>
          )}
          <label className="block text-sm font-medium">
            Email
            <input
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label className="block text-sm font-medium">
            Password
            <input
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              type="password"
              minLength={isSignup ? 8 : undefined}
              autoComplete={isSignup ? "new-password" : "current-password"}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          <button
            disabled={busy}
            className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {busy ? "Please wait..." : isSignup ? "Create account" : "Sign in"}
          </button>
        </form>
        <button
          className="mt-5 w-full text-sm font-medium text-indigo-700"
          onClick={() => {
            setMode(isSignup ? "login" : "signup");
            setError("");
          }}
        >
          {isSignup
            ? "Already registered? Sign in"
            : "Need an account? Sign up"}
        </button>
      </section>
    </main>
  );
}
