import { useEffect, useState } from "react";
import { getDueReviews, updateQuestion } from "../api/questions";
export default function ReviewsPage() {
  const [items, setItems] = useState([]);
  const [error, setError] = useState("");
  async function load() {
    try {
      setItems(await getDueReviews());
    } catch (e) {
      setError(e.message);
    }
  }
  useEffect(() => {
    load();
  }, []);
  async function reviewed(q) {
    await updateQuestion(q.id, { status: "done", next_review_at: null });
    await load();
  }
  return (
    <section className="space-y-5">
      <header>
        <p className="text-sm font-semibold uppercase tracking-wide text-indigo-600">
          Revisit
        </p>
        <h1 className="mt-1 text-3xl font-bold">Review Queue</h1>
        <p className="mt-2 text-slate-600">
          Questions whose scheduled review is due.
        </p>
      </header>
      {error && <p className="text-red-700">{error}</p>}
      {items.length === 0 ? (
        <div className="rounded-xl bg-white p-8 text-center text-slate-500 ring-1 ring-slate-200">
          No reviews due right now.
        </div>
      ) : (
        items.map((q) => (
          <article
            key={q.id}
            className="flex items-center justify-between rounded-xl bg-white p-4 ring-1 ring-slate-200"
          >
            <div>
              <h2 className="font-semibold">{q.title}</h2>
              <p className="text-sm text-slate-500">
                Due {new Date(q.next_review_at).toLocaleString()}
              </p>
            </div>
            <button
              onClick={() => reviewed(q)}
              className="rounded-lg bg-indigo-600 px-3 py-2 text-white"
            >
              Mark reviewed
            </button>
          </article>
        ))
      )}
    </section>
  );
}
