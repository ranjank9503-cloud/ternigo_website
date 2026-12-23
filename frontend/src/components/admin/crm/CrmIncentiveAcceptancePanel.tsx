"use client";

import { fetchIncentiveAcceptance, type IncentiveAcceptanceResult } from "@/lib/adminCrmApi";
import { useEffect, useState } from "react";

export default function CrmIncentiveAcceptancePanel() {
  const [result, setResult] = useState<IncentiveAcceptanceResult | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchIncentiveAcceptance()
      .then(setResult)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load."));
  }, []);

  if (error) return <p className="text-sm text-[var(--crm-danger)]">{error}</p>;
  if (!result) return <p className="crm-muted text-sm">Running PRD §18 fixtures…</p>;

  return (
    <section className="crm-card space-y-4 p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display m-0 text-lg font-bold">§18 acceptance · Meera & Kabir</h2>
        <span
          className={`crm-chip h-[26px] min-h-0 ${result.allPass ? "bg-[#e3f4f2] text-[var(--crm-success)]" : "bg-[#fdecea] text-[var(--crm-danger)]"}`}
        >
          {result.allPass ? "All pass" : "Check fixtures"}
        </span>
      </div>
      <FixtureRow label="Meera (salaried)" data={result.meera} />
      <FixtureRow label="Kabir (part-time)" data={result.kabir} />
      <p className="crm-muted m-0 text-xs">
        Journey margin rows are fixture data — accrual engine uses proportional threshold model (Meera)
        and effective PT rate (Kabir). Offline:{" "}
        <code className="text-[11px]">node backend/scripts/smoke-incentive-acceptance.mjs</code>
      </p>
    </section>
  );
}

function FixtureRow({
  label,
  data,
}: {
  label: string;
  data: IncentiveAcceptanceResult["meera"];
}) {
  return (
    <div className="rounded-xl border border-[var(--crm-line)] p-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <b>{label}</b>
        <span className={data.pass ? "text-[var(--crm-success)]" : "text-[var(--crm-danger)]"}>
          ₹{data.computedEarnedInr.toLocaleString("en-IN")} / ₹
          {data.expectedEarnedInr.toLocaleString("en-IN")}
        </span>
      </div>
      <p className="crm-muted m-0 mt-2 text-xs">
        {data.journeys.length} fixture journeys · total margin ₹
        {data.totalMarginInr.toLocaleString("en-IN")}
      </p>
      <ul className="crm-muted m-0 mt-2 list-inside list-disc text-xs">
        {data.journeys.map((j) => (
          <li key={j.journeyNumber}>
            {j.journeyNumber}: ₹{j.marginInr.toLocaleString("en-IN")} · {j.leadSource}
          </li>
        ))}
      </ul>
    </div>
  );
}