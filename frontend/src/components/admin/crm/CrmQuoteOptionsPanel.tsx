"use client";

import { patchCrmQuoteOptionAmounts, type CrmQuoteBundle } from "@/lib/adminCrmApi";
import { formatQuoteInr, QUOTE_MARGIN_FLOOR_PCT } from "@/lib/crm/quoteApproval";
import { useEffect, useState } from "react";

type Props = {
  dealId: string;
  bundle: CrmQuoteBundle | null | undefined;
  onUpdated?: (bundle: CrmQuoteBundle) => void;
};

export default function CrmQuoteOptionsPanel({ dealId, bundle, onUpdated }: Props) {
  const [editingSell, setEditingSell] = useState<Record<string, string>>({});
  const [editingCost, setEditingCost] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const draft = bundle?.activeVersion?.status === "DRAFT";

  useEffect(() => {
    const sell: Record<string, string> = {};
    const cost: Record<string, string> = {};
    for (const opt of bundle?.activeOptions ?? []) {
      const paise = opt.amountPaise ?? bundle?.activeVersion?.amountPaise ?? 0;
      sell[opt.id] = String(Math.round(paise / 100));
      if (opt.costPaise != null) cost[opt.id] = String(Math.round(opt.costPaise / 100));
    }
    setEditingSell(sell);
    setEditingCost(cost);
  }, [bundle]);

  if (!bundle?.activeVersion) {
    return (
      <p className="crm-muted m-0 text-sm">
        Save a draft proposal to snapshot itinerary options as A / B / C on the quote version.
      </p>
    );
  }

  const { activeVersion, activeOptions } = bundle;
  const versionLabel = activeVersion.quoteNumber ?? `v${activeVersion.version}`;

  if (activeOptions.length === 0) {
    return (
      <p className="crm-muted m-0 text-sm">
        Quote {versionLabel} has no options yet — add itinerary variants above (max 3).
      </p>
    );
  }

  async function onSave() {
    setBusy(true);
    setError("");
    try {
      const options = activeOptions.map((opt) => {
        const sellInr = Number(editingSell[opt.id]);
        const costInr = Number(editingCost[opt.id]);
        return {
          id: opt.id,
          amountPaise:
            Number.isFinite(sellInr) && sellInr >= 0 ? Math.round(sellInr * 100) : undefined,
          costPaise:
            Number.isFinite(costInr) && costInr >= 0 ? Math.round(costInr * 100) : undefined,
        };
      });
      const next = await patchCrmQuoteOptionAmounts(dealId, options);
      onUpdated?.(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save option prices.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="crm-muted m-0 text-[13px]">
        Version {versionLabel} · {activeVersion.status}
        {activeVersion.frozenAt ? " · frozen on send" : ""}
      </p>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {activeOptions.map((opt) => (
          <li
            key={opt.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--crm-line)] bg-[var(--crm-surface)] px-4 py-3"
          >
            <div className="min-w-0">
              <span className="crm-tag mr-2 font-mono text-xs">{opt.optionCode}</span>
              <span className="font-semibold text-[var(--crm-ink)]">
                {opt.label || opt.packageLabel}
              </span>
              {opt.isRecommended ? (
                <span className="crm-tag ml-2 bg-[#e8f5f3] text-[var(--crm-success)]">
                  Recommended
                </span>
              ) : null}
              {opt.itineraryDayCount ? (
                <span className="crm-muted ml-2 text-xs">{opt.itineraryDayCount} days</span>
              ) : null}
            </div>
            {draft ? (
              <div className="flex shrink-0 flex-wrap items-center gap-2 text-sm">
                <label className="flex items-center gap-1">
                  <span className="crm-muted text-xs">Sell ₹</span>
                  <input
                    type="number"
                    min={0}
                    className="crm-input w-24 text-right tabular-nums"
                    value={editingSell[opt.id] ?? ""}
                    onChange={(e) =>
                      setEditingSell((prev) => ({ ...prev, [opt.id]: e.target.value }))
                    }
                  />
                </label>
                <label className="flex items-center gap-1">
                  <span className="crm-muted text-xs">Cost ₹</span>
                  <input
                    type="number"
                    min={0}
                    className="crm-input w-24 text-right tabular-nums"
                    value={editingCost[opt.id] ?? ""}
                    placeholder="—"
                    onChange={(e) =>
                      setEditingCost((prev) => ({ ...prev, [opt.id]: e.target.value }))
                    }
                  />
                </label>
              </div>
            ) : (
              <span className="shrink-0 text-sm font-semibold tabular-nums">
                {formatQuoteInr(opt.amountPaise ?? activeVersion.amountPaise)}
                {opt.marginPercent != null ? (
                  <span className="crm-muted ml-2 text-xs font-normal">
                    {opt.marginPercent}% margin
                  </span>
                ) : null}
              </span>
            )}
          </li>
        ))}
      </ul>
      {draft ? (
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            className="crm-btn-primary"
            disabled={busy}
            onClick={() => void onSave()}
          >
            {busy ? "Saving…" : "Save options · Q6 rollup"}
          </button>
          <span className="crm-muted text-xs">
            Line items from priced itinerary rows roll into Q6 (floor {QUOTE_MARGIN_FLOOR_PCT}%).
            Traveller picks A/B/C on the public link.
          </span>
        </div>
      ) : null}
      {error ? <p className="m-0 text-sm text-[var(--crm-danger)]">{error}</p> : null}
    </div>
  );
}