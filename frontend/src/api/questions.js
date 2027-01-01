const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: { "Content-Type": "application/json", ...(localStorage.getItem("access_token") ? { Authorization: `Bearer ${localStorage.getItem("access_token")}` } : {}), ...options.headers },
    ...options,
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

export function bulkImportQuestions(difficulty, questions) {
  return request("/api/questions/bulk", {
    method: "POST",
    body: JSON.stringify({ difficulty, questions }),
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

export function getTopicGuides() {
  return request("/api/topic-guides/");
}

export function saveTopicGuide(topicGuide) {
  return request("/api/topic-guides/", {
    method: "PUT",
    body: JSON.stringify(topicGuide),
  });
}

export function getAttempts(id) {
  return request(`/api/questions/${encodeURIComponent(id)}/attempts`);
}

export function getAllAttempts() {
  return request("/api/questions/attempts/all");
}

export function addAttempt(id, attempt) {
  return request(`/api/questions/${encodeURIComponent(id)}/attempts`, {
    method: "POST",
    body: JSON.stringify(attempt),
  });
}

export function getReviewQueue() {
  return request("/api/questions/reviews");
}

export function completeQuestionReview(id, notes = null) {
  return request(`/api/questions/reviews/${encodeURIComponent(id)}/complete`, {
    method: "POST",
    body: JSON.stringify({ notes }),
  });
}

export function postponeQuestionReview(id, nextReviewAt) {
  return request(`/api/questions/reviews/${encodeURIComponent(id)}/postpone`, {
    method: "POST",
    body: JSON.stringify({ next_review_at: nextReviewAt }),
  });
}

export function skipQuestionReview(id, notes = null) {
  return request(`/api/questions/reviews/${encodeURIComponent(id)}/skip`, {
    method: "POST",
    body: JSON.stringify({ notes }),
  });
}
