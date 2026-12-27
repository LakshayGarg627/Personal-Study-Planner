import { useEffect, useState } from "react";
import { Route, Routes } from "react-router";
import { getCurrentUser } from "./api/auth";
import Topbar from "./components/Topbar";
import AuthPage from "./pages/AuthPage";
import DashboardPage from "./pages/DashboardPage";
import QuestionsPage from "./pages/QuestionsPage";
import PlannerPage from "./pages/PlannerPage";
import WeeklyTasksPage from "./pages/WeeklyTasksPage";
import ReviewsPage from "./pages/ReviewsPage";
import ProgressPage from "./pages/ProgressPage";
import SettingsPage from "./pages/SettingsPage";
import AccountPage from "./pages/AccountPage";
import { SettingsProvider } from "./contexts/SettingsContext";

function App() {
  const [user, setUser] = useState(null);
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    if (!localStorage.getItem("access_token")) {
      setCheckingSession(false);
      return;
    }
    getCurrentUser()
      .then(setUser)
      .catch(() => localStorage.removeItem("access_token"))
      .finally(() => setCheckingSession(false));
  }, []);

  function signOut() {
    localStorage.removeItem("access_token");
    setUser(null);
  }

  if (checkingSession)
    return (
      <div className="grid min-h-screen place-items-center text-slate-500">
        Loading your account...
      </div>
    );
  if (!user) return <AuthPage onAuthenticated={setUser} />;

  return (
    <SettingsProvider>
      <div className="min-h-screen bg-slate-50 text-slate-900">
        <Topbar user={user} onLogout={signOut} />
        <main className="mx-auto max-w-7xl px-6 py-8">
          <Routes>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/questions" element={<QuestionsPage />} />
            <Route path="/planner" element={<PlannerPage />} />
            <Route path="/planner/tasks" element={<WeeklyTasksPage />} />
            <Route path="/reviews" element={<ReviewsPage />} />
            <Route path="/progress" element={<ProgressPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route
              path="/account"
              element={
                <AccountPage
                  user={user}
                  onAuthenticated={setUser}
                  onLogout={signOut}
                />
              }
            />{" "}
          </Routes>
        </main>
      </div>
    </SettingsProvider>
  );
}

export default App;
