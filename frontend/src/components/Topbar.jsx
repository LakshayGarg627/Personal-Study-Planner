import { useEffect, useRef, useState } from "react";
import { NavLink, useLocation } from "react-router";
import NotificationBell from "./NotificationBell";
import { useSettings } from "../contexts/SettingsContext";

const tabs = [
  { label: "Dashboard", to: "/" },
  { label: "Questions", to: "/questions" },
  { label: "Weekly planner", to: "/planner" },
  { label: "Reviews", to: "/reviews" },
  { label: "Progress", to: "/progress" },
];

export default function Topbar({ user, onLogout }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [themeSaving, setThemeSaving] = useState(false);
  const { settings, settingsLoaded, saveTheme } = useSettings();
  const menuRef = useRef(null);
  const location = useLocation();
  const fullName = `${user.first_name} ${user.last_name}`.trim();

  async function toggleTheme() {
    if (!settingsLoaded || themeSaving) return;

    setThemeSaving(true);
    try {
      await saveTheme(settings.theme === "dark" ? "light" : "dark");
    } catch (error) {
      console.error("Could not save theme preference:", error);
    } finally {
      setThemeSaving(false);
    }
  }

  useEffect(() => {
    if (!menuOpen) return undefined;

    function handlePointerDown(event) {
      if (!menuRef.current?.contains(event.target)) {
        setMenuOpen(false);
      }
    }

    function handleKeyDown(event) {
      if (event.key === "Escape") setMenuOpen(false);
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-4 sm:flex-nowrap sm:justify-between sm:px-6">
        <NavLink
          to="/"
          className="order-1 shrink-0 text-lg font-bold tracking-tight text-slate-900"
        >
          Study Planner
        </NavLink>
        <nav
          className="order-3 -mx-4 flex w-[calc(100%+2rem)] gap-1 overflow-x-auto px-4 sm:order-2 sm:mx-0 sm:w-auto sm:px-0"
          aria-label="Main navigation"
        >
          {tabs.map((tab) => (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={tab.to === "/"}
              className={({ isActive }) =>
                `whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium ${isActive ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"}`
              }
            >
              {tab.label}
            </NavLink>
          ))}
        </nav>
        <div className="order-2 ml-auto flex shrink-0 items-center gap-2 sm:order-3 sm:ml-0">
          <NotificationBell user={user} />
          <button
            type="button"
            onClick={toggleTheme}
            disabled={!settingsLoaded || themeSaving}
            aria-label={`Switch to ${settings.theme === "dark" ? "light" : "dark"} mode`}
            title={`Switch to ${settings.theme === "dark" ? "light" : "dark"} mode`}
            className="grid h-10 w-10 place-items-center rounded-full border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:cursor-wait disabled:opacity-60"
          >
            {settings.theme === "dark" ? (
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                className="h-5 w-5"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" />
              </svg>
            ) : (
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                className="h-5 w-5"
                aria-hidden="true"
              >
                <path d="M20.2 15.2A8.5 8.5 0 0 1 8.8 3.8 8.5 8.5 0 1 0 20.2 15.2Z" />
              </svg>
            )}
          </button>
          <div ref={menuRef} className="relative">
            <button
              aria-label="Open user menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((open) => !open)}
              className="grid h-10 w-10 place-items-center rounded-full bg-indigo-100 text-indigo-700 hover:bg-indigo-200"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                className="h-5 w-5"
                aria-hidden="true"
              >
                <circle cx="12" cy="8" r="3.5" />
                <path d="M4.8 20a7.2 7.2 0 0 1 14.4 0" />
              </svg>
            </button>
            {menuOpen && (
              <div className="absolute right-0 top-12 z-50 w-64 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
                <div className="border-b border-slate-100 px-3 py-3">
                  <p className="font-semibold text-slate-900">{fullName}</p>
                  <p className="mt-1 truncate text-xs text-slate-500">
                    {user.email}
                  </p>
                </div>
                <NavLink
                  onClick={() => setMenuOpen(false)}
                  to="/account"
                  className="mt-1 block rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-100"
                >
                  Account
                </NavLink>
                <NavLink
                  onClick={() => setMenuOpen(false)}
                  to="/settings"
                  className="block rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-100"
                >
                  Settings
                </NavLink>
                <button
                  onClick={onLogout}
                  className="mt-1 block w-full rounded-lg px-3 py-2 text-left text-sm font-semibold text-rose-700 hover:bg-rose-50"
                >
                  Sign out
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
