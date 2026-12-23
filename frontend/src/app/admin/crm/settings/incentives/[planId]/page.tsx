"use client";

import CrmPage from "@/components/admin/crm/CrmPage";
import {
  fetchIncentivePlan,
  patchIncentivePlan,
  proposeIncentivePlanLive,
} from "@/lib/adminCrmApi";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

export default function CrmIncentivePlanEditPage() {
  const params = useParams();
  const planId = String(params.planId ?? "");
  const [name, setName] = useState("");
  const [status, setStatus] = useState("draft");
  const [configJson, setConfigJson] = useState("{}");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetchIncentivePlan(planId)
      .then((plan) => {
        setName(plan.name);
        setStatus(plan.status);
        setConfigJson(JSON.stringify(plan.config ?? {}, null, 2));
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load."));
  }, [planId]);

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const config = JSON.parse(configJson) as Record<string, unknown>;
      await patchIncentivePlan(planId, { name, status, config });
      setMessage("Plan saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <CrmPage title="Edit incentive plan" description="G7 · Threshold, rates, and pay-after-travel flags.">
      <p className="mb-4 text-sm">
        <Link href="/admin/crm/settings/incentives" className="font-semibold text-[var(--crm-accent)]">
          ← All plans
        </Link>
      </p>
      {error ? <p className="text-sm text-[var(--crm-danger)]">{error}</p> : null}
      {message ? <p className="text-sm text-[var(--crm-accent)]">{message}</p> : null}
      <form onSubmit={onSave} className="crm-card max-w-2xl space-y-4 p-6">
        <label className="block text-sm font-semibold">
          Plan name
          <input className="crm-input mt-2 w-full" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="block text-sm font-semibold">
          Status
          <select className="crm-input mt-2 w-full" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="draft">Draft</option>
            <option value="live">Live</option>
            <option value="archived">Archived</option>
          </select>
        </label>
        <label className="block text-sm font-semibold">
          Config JSON
          <textarea
            className="crm-input mt-2 min-h-[280px] w-full font-mono text-xs"
            value={configJson}
            onChange={(e) => setConfigJson(e.target.value)}
            spellCheck={false}
          />
        </label>
        <p className="crm-muted m-0 text-xs">
          Example:{" "}
          <code>
            {`{ "marginThresholdPct": 8, "ratePct": 5, "payAfterTravel": true, "leadSourceRates": { "referral": 7 } }`}
          </code>
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="submit" className="crm-btn-primary text-sm" disabled={busy}>
            Save draft
          </button>
          <button
            type="button"
            className="crm-btn-quiet text-sm"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                const config = JSON.parse(configJson) as Record<string, unknown>;
                await patchIncentivePlan(planId, { name, status, config });
                const prop = await proposeIncentivePlanLive(planId, config);
                setMessage(`Proposed for approval · ${prop.approvalId.slice(0, 8)}…`);
              } catch (err) {
                setError(err instanceof Error ? err.message : "Propose failed.");
              } finally {
                setBusy(false);
              }
            }}
          >
            Propose go-live (four-eyes)
          </button>
        </div>
      </form>
    </CrmPage>
  );
}