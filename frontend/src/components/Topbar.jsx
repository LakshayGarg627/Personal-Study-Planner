import { useEffect, useRef, useState } from "react";
import { NavLink, useLocation } from "react-router";
import NotificationBell from "./NotificationBell";

const tabs = [
  { label: "Dashboard", to: "/" },
  { label: "Questions", to: "/questions" },
  { label: "Weekly planner", to: "/planner" },
  { label: "Reviews", to: "/reviews" },
  { label: "Progress", to: "/progress" },
];

export default function Topbar({ user, onLogout }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);
  const location = useLocation();
  const fullName = `${user.first_name} ${user.last_name}`.trim();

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
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-6 py-4">
        <NavLink
          to="/"
          className="text-lg font-bold tracking-tight text-slate-900"
        >
          Study Planner
        </NavLink>
        <nav
          className="flex gap-1 overflow-x-auto"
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
        <div className="flex items-center gap-2">
          <NotificationBell user={user} />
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
              <div className="absolute right-0 top-12 z-50 w-64 overflow-hidden rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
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
