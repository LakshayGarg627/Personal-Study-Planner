import { NavLink } from "react-router";

const tabs = [
  { label: "Dashboard", to: "/" },
  { label: "Questions", to: "/questions" },
  { label: "Weekly planner", to: "/planner" },
  { label: "Reviews", to: "/reviews" },
  { label: "Progress", to: "/progress" },
  { label: "Settings", to: "/settings" },
];

export default function Topbar({ userEmail, onLogout }) {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-6 py-4">
        <NavLink to="/" className="text-lg font-bold tracking-tight text-slate-900">Study Planner</NavLink>
        <nav className="flex gap-1 overflow-x-auto" aria-label="Main navigation">
          {tabs.map((tab) => (
            <NavLink key={tab.to} to={tab.to} end={tab.to === "/"} className={({ isActive }) => `whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium ${isActive ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"}`}>
              {tab.label}
            </NavLink>
          ))}
        </nav>
        <div className="flex items-center gap-3 text-sm">
          <span className="hidden text-slate-500 sm:inline">{userEmail}</span>
          <button onClick={onLogout} className="rounded-lg border border-slate-300 px-3 py-2 font-medium text-slate-700 hover:bg-slate-50">Sign out</button>
        </div>
      </div>
    </header>
  );
}
