const API_BASE_URL = "http://127.0.0.1:8000";
async function request(path, options = {}) {
  const token = localStorage.getItem("access_token");
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  if (!response.ok)
    throw new Error(
      (await response.text()) || `Request failed (${response.status})`,
    );
  return response.status === 204 ? null : response.json();
}

export function getPlannerBlocks(weekStart) {
  return request(
    `/api/planner/blocks?week_start=${encodeURIComponent(weekStart)}`,
  );
}
export function createPlannerBlock(block) {
  return request("/api/planner/blocks", {
    method: "POST",
    body: JSON.stringify(block),
  });
}
export function updatePlannerBlock(id, changes) {
  return request(`/api/planner/blocks/${id}`, {
    method: "PATCH",
    body: JSON.stringify(changes),
  });
}
export function deletePlannerBlock(id) {
  return request(`/api/planner/blocks/${id}`, { method: "DELETE" });
}
export function getPlannerTemplates() {
  return request("/api/planner/templates");
}
export function createPlannerTemplate(template) {
  return request("/api/planner/templates", {
    method: "POST",
    body: JSON.stringify(template),
  });
}
export function applyPlannerTemplate(id, weekStart) {
  return request(`/api/planner/templates/${id}/apply`, {
    method: "POST",
    body: JSON.stringify({ week_start: weekStart }),
  });
}
export function copyPlannerWeek(sourceWeek, targetWeek) {
  return request("/api/planner/copy-week", {
    method: "POST",
    body: JSON.stringify({ source_week: sourceWeek, target_week: targetWeek }),
  });
}
