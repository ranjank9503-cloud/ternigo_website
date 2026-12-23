"use client";

import { fetchTravelerWallet, type TravelerWalletLedgerEntry } from "@/lib/authApi";
import { formatInr } from "@/lib/pricing";
import { useEffect, useState } from "react";

function ledgerLabel(entry: TravelerWalletLedgerEntry) {
  if (entry.entryType === "credit_admin") return "Credit added";
  if (entry.entryType === "credit_referral_signup") return "Referral bonus";
  if (entry.entryType === "debit_booking" || entry.entryType === "debit_booking_admin") {
    return "Used on booking";
  }
  return entry.entryType;
}

export default function AccountWalletPanel() {
  const [balanceInr, setBalanceInr] = useState<number | null>(null);
  const [ledger, setLedger] = useState<TravelerWalletLedgerEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchTravelerWallet()
      .then((data) => {
        setBalanceInr(data.balanceInr);
        setLedger(data.ledger);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load wallet."))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <p className="mt-8 text-slate-500">Loading wallet…</p>;
  }

  if (error) {
    return (
      <p className="mt-8 text-sm text-red-600" role="alert">
        {error}
      </p>
    );
  }

  return (
    <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-ocean">Ternigo wallet</h2>
          <p className="mt-1 text-sm text-slate-600">
            Credits from refunds or promotions — apply at checkout on your next booking.
          </p>
        </div>
        <p className="text-2xl font-bold text-ocean">{formatInr(balanceInr ?? 0)}</p>
      </div>

      {ledger.length > 0 ? (
        <ul className="mt-6 divide-y divide-slate-100 border-t border-slate-100 pt-4">
          {ledger.slice(0, 8).map((entry) => {
            const deltaInr = Math.round(entry.deltaPaise / 100);
            const isCredit = deltaInr > 0;
            return (
              <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <div>
                  <p className="font-medium text-slate-900">{ledgerLabel(entry)}</p>
                  {entry.note ? <p className="text-slate-500">{entry.note}</p> : null}
                  <p className="text-xs text-slate-400">
                    {new Date(entry.createdAt).toLocaleString()}
                  </p>
                </div>
                <span
                  className={`font-semibold ${isCredit ? "text-emerald-700" : "text-slate-800"}`}
                >
                  {isCredit ? "+" : ""}
                  {formatInr(deltaInr)}
                </span>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-4 text-sm text-slate-500">No wallet activity yet.</p>
      )}
    </section>
  );
}
