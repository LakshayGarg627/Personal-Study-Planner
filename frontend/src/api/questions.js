const API_BASE_URL = "http://127.0.0.1:8000";
async function request(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: { "Content-Type": "application/json", ...options.headers },
    ...options,
  });
  if (!response.ok)
    throw new Error(
      (await response.text()) || `Request failed (${response.status})`,
    );
  return response.status === 204 ? null : response.json();
}
export function getQuestions(filters = {}) {
  const params = new URLSearchParams(
    Object.fromEntries(Object.entries(filters).filter(([, value]) => value)),
  );
  return request(`/api/questions/${params.size ? `?${params}` : ""}`);
}
export function getDueReviews() {
  return request("/api/questions/due");
}
export function createQuestion(question) {
  return request("/api/questions/", {
    method: "POST",
    body: JSON.stringify(question),
  });
}
export function updateQuestion(id, changes) {
  return request(`/api/questions/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(changes),
  });
}
export function deleteQuestion(id) {
  return request(`/api/questions/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}
export function getAttempts(id) {
  return request(`/api/questions/${encodeURIComponent(id)}/attempts`);
}
export function addAttempt(id, attempt) {
  return request(`/api/questions/${encodeURIComponent(id)}/attempts`, {
    method: "POST",
    body: JSON.stringify(attempt),
  });
}
