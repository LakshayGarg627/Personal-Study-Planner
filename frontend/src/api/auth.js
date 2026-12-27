const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

async function request(path, options = {}) {
  const token = localStorage.getItem("access_token");
  const headers = { "Content-Type": "application/json", ...options.headers };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });
  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const data = await response.json();
      message = data.detail ?? message;
    } catch {
      message = (await response.text()) || message;
    }
    throw new Error(
      typeof message === "string" ? message : JSON.stringify(message),
    );
  }
  return response.status === 204 ? null : response.json();
}

export function signIn(email, password) {
  return request("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export function signUp(account) {
  return request("/api/auth/signup", {
    method: "POST",
    body: JSON.stringify(account),
  });
}

export function getCurrentUser() {
  return request("/api/auth/me");
}

export function getUserSettings() {
  return request("/api/settings/");
}

export function updateUserSettings(settings) {
  return request("/api/settings/", {
    method: "PATCH",
    body: JSON.stringify(settings),
  });
}

async function downloadFile(path, fallbackFilename) {
  const token = localStorage.getItem("access_token");
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || `Download failed (${response.status})`);
  }

  const blob = await response.blob();
  const disposition = response.headers.get("content-disposition") || "";
  const filenameMatch = disposition.match(/filename="?([^";]+)"?/i);
  const filename = filenameMatch?.[1] || fallbackFilename;

  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = objectUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();

  URL.revokeObjectURL(objectUrl);
}

export function downloadStudyPlannerBackup() {
  return downloadFile("/api/settings/export.json", "study-planner-backup.json");
}

export function downloadQuestionsExcel() {
  return downloadFile(
    "/api/settings/export/questions.xlsx",
    "study-planner-questions.xlsx",
  );
}

export function changePassword(currentPassword, newPassword, confirmPassword) {
  return request("/api/auth/change-password", {
    method: "POST",
    body: JSON.stringify({
      current_password: currentPassword,
      new_password: newPassword,
      confirm_password: confirmPassword,
    }),
  });
}

export function deleteAccount(password) {
  return request("/api/auth/me", {
    method: "DELETE",
    body: JSON.stringify({ password }),
  });
}