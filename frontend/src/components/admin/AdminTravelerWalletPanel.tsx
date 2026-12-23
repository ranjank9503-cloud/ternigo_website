"use client";

import {
  adminCreditTravelerWallet,
  adminFetchTravelerWallet,
  adminSearchTravelers,
  type AdminTravelerSearchHit,
} from "@/lib/adminApi";
import { formatInr } from "@/lib/pricing";
import { useCallback, useState } from "react";

export default function AdminTravelerWalletPanel() {
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<AdminTravelerSearchHit[]>([]);
  const [searching, setSearching] = useState(false);
  const [selected, setSelected] = useState<AdminTravelerSearchHit | null>(null);
  const [balanceInr, setBalanceInr] = useState<number | null>(null);
  const [amountInr, setAmountInr] = useState("");
  const [note, setNote] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const runSearch = useCallback(async () => {
    const q = query.trim();
    if (q.length < 3) {
      setError("Enter at least 3 characters (email, phone, or name).");
      return;
    }
    setSearching(true);
    setError("");
    setMessage("");
    try {
      const travelers = await adminSearchTravelers(q);
      setHits(travelers);
      if (travelers.length === 0) setError("No traveler accounts found.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Search failed.");
    } finally {
      setSearching(false);
    }
  }, [query]);

  async function selectTraveler(traveler: AdminTravelerSearchHit) {
    setSelected(traveler);
    setMessage("");
    setError("");
    try {
      const wallet = await adminFetchTravelerWallet(traveler.id);
      setBalanceInr(wallet.balanceInr);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load wallet.");
      setBalanceInr(null);
    }
  }

  async function onCredit(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const result = await adminCreditTravelerWallet({
        userId: selected.id,
        amountInr: Number(amountInr),
        note,
      });
      setBalanceInr(result.balanceInr);
      setAmountInr("");
      setNote("");
      setMessage(`Credited. New balance ${formatInr(result.balanceInr)}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not credit wallet.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="mt-8 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 className="text-lg font-semibold text-ocean">Traveler wallets</h2>
      <p className="mt-1 text-sm text-slate-600">
        Super admin only — add INR credits to a customer wallet for refunds or promotions.
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Email, mobile, or name"
          className="min-w-[220px] flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm"
        />
        <button
          type="button"
          onClick={runSearch}
          disabled={searching}
          className="rounded-lg bg-ocean px-4 py-2 text-sm font-semibold text-white hover:bg-ocean/90 disabled:opacity-60"
        >
          {searching ? "Searching…" : "Search"}
        </button>
      </div>

      {hits.length > 0 && (
        <ul className="mt-4 divide-y divide-slate-100 rounded-lg border border-slate-100">
          {hits.map((t) => (
            <li key={t.id}>
              <button
                type="button"
                onClick={() => selectTraveler(t)}
                className={`flex w-full flex-col items-start px-4 py-3 text-left text-sm hover:bg-sky-50 ${
                  selected?.id === t.id ? "bg-sky-50" : ""
                }`}
              >
                <span className="font-medium text-slate-900">{t.fullName || "Traveler"}</span>
                <span className="text-slate-500">{t.email} · {t.phone}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {selected && (
        <form onSubmit={onCredit} className="mt-6 rounded-lg border border-slate-100 bg-arctic/40 p-4">
          <p className="text-sm font-medium text-slate-800">
            {selected.fullName} — balance {formatInr(balanceInr ?? 0)}
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold uppercase text-slate-500">Amount (INR)</label>
              <input
                required
                type="number"
                min={1}
                step={1}
                value={amountInr}
                onChange={(e) => setAmountInr(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs font-semibold uppercase text-slate-500">Note (optional)</label>
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. Cancellation refund"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="mt-4 rounded-lg bg-coral px-4 py-2 text-sm font-semibold text-white hover:bg-coral-hover disabled:opacity-60"
          >
            {saving ? "Adding…" : "Add credit"}
          </button>
        </form>
      )}

      {message ? <p className="mt-3 text-sm text-emerald-700">{message}</p> : null}
      {error ? <p className="mt-3 text-sm text-red-600">{error}</p> : null}
    </section>
  );
}
