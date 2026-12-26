import { createContext, useContext, useEffect, useState } from "react";
import { getUserSettings } from "../api/auth";

const defaultSettings = {
  week_start_day: "monday",
  review_intervals: [1, 3, 7, 14],
  review_reminders_enabled: true,
  planner_reminders_enabled: true,
  planner_reminder_minutes: 30,
};

const SettingsContext = createContext(null);

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(defaultSettings);
  const [settingsLoaded, setSettingsLoaded] = useState(false);

  useEffect(() => {
    getUserSettings()
      .then(setSettings)
      .catch((error) => {
        console.error("Could not load user settings:", error);
      })
      .finally(() => setSettingsLoaded(true));
  }, []);

  return (
    <SettingsContext.Provider value={{ settings, setSettings, settingsLoaded }}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const context = useContext(SettingsContext);

  if (!context) {
    throw new Error("useSettings must be used inside SettingsProvider");
  }

  return context;
}
