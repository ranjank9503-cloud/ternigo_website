"use client";

import type { AdminFaqItem } from "@/lib/adminApi";
import { useCallback, useState } from "react";

function newBlankItem(sortOrder: number): AdminFaqItem {
  return {
    id: crypto.randomUUID(),
    question: "",
    answer: "",
    published: true,
    sortOrder,
  };
}

type Props = {
  initialItems: AdminFaqItem[];
  onSave: (items: AdminFaqItem[]) => Promise<void>;
};

export default function FaqEditor({ initialItems, onSave }: Props) {
  const [items, setItems] = useState<AdminFaqItem[]>(initialItems);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const updateItem = useCallback((index: number, patch: Partial<AdminFaqItem>) => {
    setItems((prev) => prev.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  }, []);

  const moveItem = useCallback((index: number, direction: -1 | 1) => {
    setItems((prev) => {
      const next = [...prev];
      const target = index + direction;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next.map((item, i) => ({ ...item, sortOrder: i }));
    });
  }, []);

  async function handleSave() {
    setError("");
    setMessage("");
    const complete = items.filter((item) => item.question.trim() && item.answer.trim());
    const incomplete = items.filter(
      (item) =>
        (item.question.trim() && !item.answer.trim()) ||
        (!item.question.trim() && item.answer.trim()),
    );
    if (incomplete.length > 0) {
      setError("Each FAQ needs both a question and an answer, or leave both empty to discard.");
      return;
    }
    setSaving(true);
    try {
      await onSave(complete.map((item, i) => ({ ...item, sortOrder: i })));
      setItems(complete.map((item, i) => ({ ...item, sortOrder: i })));
      setMessage("Saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mt-8 space-y-6">
      {items.map((item, index) => (
        <div
          key={item.id}
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              FAQ {index + 1}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-2 text-xs text-slate-600">
                <input
                  type="checkbox"
                  checked={item.published !== false}
                  onChange={(e) => updateItem(index, { published: e.target.checked })}
                  className="rounded border-slate-300"
                />
                Show on site
              </label>
              <button
                type="button"
                disabled={index === 0}
                onClick={() => moveItem(index, -1)}
                className="rounded-lg px-2 py-1 text-xs text-slate-600 hover:bg-slate-100 disabled:opacity-40"
              >
                Move up
              </button>
              <button
                type="button"
                disabled={index === items.length - 1}
                onClick={() => moveItem(index, 1)}
                className="rounded-lg px-2 py-1 text-xs text-slate-600 hover:bg-slate-100 disabled:opacity-40"
              >
                Move down
              </button>
              <button
                type="button"
                onClick={() => setItems((prev) => prev.filter((_, i) => i !== index))}
                className="rounded-lg px-2 py-1 text-xs text-red-600 hover:bg-red-50"
              >
                Remove
              </button>
            </div>
          </div>
          <label className="block text-xs font-medium text-slate-600">
            Question
            <input
              type="text"
              value={item.question}
              onChange={(e) => updateItem(index, { question: e.target.value })}
              placeholder="e.g. Can I change my travel dates after booking?"
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </label>
          <label className="mt-3 block text-xs font-medium text-slate-600">
            Answer
            <textarea
              rows={4}
              value={item.answer}
              onChange={(e) => updateItem(index, { answer: e.target.value })}
              placeholder="Write a clear, traveller-friendly answer…"
              className="mt-1 w-full resize-y rounded-xl border border-slate-200 px-3 py-2 text-sm leading-relaxed"
            />
          </label>
        </div>
      ))}

      <button
        type="button"
        onClick={() => setItems((prev) => [...prev, newBlankItem(prev.length)])}
        className="text-sm font-semibold text-sky-800 hover:underline"
      >
        + Add question
      </button>

      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      {message ? <p className="text-sm text-emerald-700">{message}</p> : null}

      <button
        type="button"
        disabled={saving}
        onClick={() => void handleSave()}
        className="rounded-xl bg-ocean px-5 py-2.5 text-sm font-semibold text-white hover:bg-ocean/90 disabled:opacity-60"
      >
        {saving ? "Saving…" : "Save FAQs"}
      </button>
    </div>
  );
}