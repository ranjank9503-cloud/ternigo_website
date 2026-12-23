"use client";

import {
  fetchCrmAgentSettings,
  patchCrmAutoAssignSettings,
  type CrmAutoAssignConfig,
  type CrmAssignmentPool,
} from "@/lib/adminApi";
import Link from "next/link";
import { CrmLoadingState } from "@/components/admin/crm/fm0/CrmLoading";
import { useCallback, useEffect, useState } from "react";

function strategyLabel(s: string) {
  switch (s) {
    case "least_loaded":
      return "Least loaded";
    case "round_robin":
      return "Round robin";
    case "weighted":
      return "Weighted";
    default:
      return s;
  }
}

function poolLabel(pools: CrmAssignmentPool[], id: string) {
  const p = pools.find((x) => x.id === id);
  return p?.label ?? (id || "Default pool");
}

export default function CrmAssignmentRulesPanel() {
  const [autoAssign, setAutoAssign] = useState<CrmAutoAssignConfig | null>(null);
  const [pools, setPools] = useState<CrmAssignmentPool[]>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchCrmAgentSettings();
      setAutoAssign(data.autoAssign);
      setPools(data.pools ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load assignment rules.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function save() {
    if (!autoAssign) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const { autoAssign: next } = await patchCrmAutoAssignSettings({
        enabled: autoAssign.enabled,
        strategy: autoAssign.strategy,
        skipAgentsAtCapacity: autoAssign.skipAgentsAtCapacity,
        fallbackWhenAllAtCapacity: autoAssign.fallbackWhenAllAtCapacity,
      });
      setAutoAssign(next);
      setMessage("Rules saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <CrmLoadingState message="Loading assignment rules…" className="py-16" />;
  }

  if (!autoAssign) {
    return <p className="text-sm text-[var(--crm-danger)]">{error || "No auto-assign config."}</p>;
  }

  const defaultPool = poolLabel(pools, autoAssign.routing.defaultPoolId);
  const matchLocale = autoAssign.routing.matchLocale;

  return (
    <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
      <div className="flex flex-col gap-3">
        <RuleCard
          order="1"
          title="Repeat customer"
          detail="IF stage = Customer → previous Travel Expert; if unavailable, their Team Lead"
          on
        />
        <RuleCard
          order="2"
          title="Needs qualification"
          detail="IF score below threshold OR required fields missing → Qualification team · round robin (LQE pool)"
          on
        />

        <section
          className="crm-card border-2 border-[var(--crm-ink)] p-5"
          aria-labelledby="rule-dest-title"
        >
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <span className="crm-chip bg-[var(--crm-ink)] text-white">3</span>
            <h2 id="rule-dest-title" className="font-display m-0 flex-1 text-lg font-bold">
              Qualified → Travel Expert by destination
            </h2>
            <span className="crm-chip bg-[#e3f4f2] text-[var(--crm-success)]">● On</span>
          </div>
          <p className="crm-muted m-0 text-sm leading-relaxed">
            WHEN stage is Qualified → assign to pool <b className="text-[var(--crm-ink)]">{defaultPool}</b>{" "}
            using <b className="text-[var(--crm-ink)]">{strategyLabel(autoAssign.strategy)}</b>
            {matchLocale ? " · prefer language match" : ""}. Per-agent destination allowlists are in agent
            settings below.
          </p>
          <div className="mt-4 flex flex-col gap-2 text-sm">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={autoAssign.skipAgentsAtCapacity}
                onChange={(e) =>
                  setAutoAssign((c) => (c ? { ...c, skipAgentsAtCapacity: e.target.checked } : c))
                }
                className="h-[18px] w-[18px] accent-[var(--crm-ink)]"
              />
              Skip anyone at capacity, on leave or off shift
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={autoAssign.routing.matchLocale}
                onChange={(e) =>
                  setAutoAssign((c) =>
                    c ? { ...c, routing: { ...c.routing, matchLocale: e.target.checked } } : c,
                  )
                }
                className="h-[18px] w-[18px] accent-[var(--crm-ink)]"
              />
              Prefer a Travel Expert who speaks the traveller&apos;s language
            </label>
          </div>
        </section>

        <RuleCard
          order="4"
          title="Channel overrides"
          detail={`Inquiry ingest and manual create use tier/channel pools · fallback ${autoAssign.fallbackWhenAllAtCapacity}`}
          on={autoAssign.enabled}
        />

        <section className="crm-card flex flex-wrap items-center gap-3 bg-[var(--crm-surface)] p-4">
          <span className="crm-chip crm-chip--today">Fallback</span>
          <span className="min-w-0 flex-1 text-sm">
            <b>No rule matched, or nobody available</b>
            <br />
            <span className="crm-muted">
              → {autoAssign.fallbackWhenAllAtCapacity} · SLA worker alerts on overdue assignment
            </span>
          </span>
          <Link href="/admin/users" className="text-sm font-semibold text-[var(--crm-accent)]">
            Edit pools
          </Link>
        </section>

        {message ? <p className="m-0 text-sm text-[var(--crm-success)]">{message}</p> : null}
        {error ? <p className="m-0 text-sm text-[var(--crm-danger)]">{error}</p> : null}
      </div>

      <aside className="flex flex-col gap-4">
        <section className="crm-card p-5" aria-labelledby="policy-title">
          <h2 id="policy-title" className="font-display m-0 text-lg font-bold">
            Live policy
          </h2>
          <label className="mt-4 flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={autoAssign.enabled}
              onChange={(e) =>
                setAutoAssign((c) => (c ? { ...c, enabled: e.target.checked } : c))
              }
              className="h-[18px] w-[18px] accent-[var(--crm-ink)]"
            />
            Auto-assignment enabled
          </label>
          <label className="mt-3 block text-sm">
            <span className="crm-muted block text-[13px] font-semibold">Default strategy</span>
            <select
              value={autoAssign.strategy}
              onChange={(e) =>
                setAutoAssign((c) =>
                  c ? { ...c, strategy: e.target.value as CrmAutoAssignConfig["strategy"] } : c,
                )
              }
              className="mt-1 h-11 w-full rounded-xl border border-[var(--crm-line-strong)] px-3 font-inherit"
            >
              <option value="least_loaded">Least loaded</option>
              <option value="round_robin">Round robin</option>
              <option value="weighted">Weighted</option>
            </select>
          </label>
          <button type="button" className="crm-btn-primary mt-4 w-full" disabled={busy} onClick={save}>
            {busy ? "Saving…" : "Save rules"}
          </button>
        </section>

        <section className="crm-card p-5 text-sm" aria-labelledby="cap-title">
          <h2 id="cap-title" className="font-display m-0 text-lg font-bold">
            Capacity limits
          </h2>
          <p className="crm-muted mt-2 m-0 leading-relaxed">
            Default max active leads:{" "}
            <b className="text-[var(--crm-ink)]">
              {autoAssign.defaultMaxActiveLeads ?? "Unlimited"}
            </b>
            . Per-agent overrides on{" "}
            <Link href="/admin/users" className="font-semibold text-[var(--crm-accent)]">
              Users
            </Link>{" "}
            and in the legacy CRM agent table.
          </p>
        </section>

        <section className="crm-card p-5 text-sm">
          <h2 className="font-display m-0 text-base font-bold">Full editor</h2>
          <p className="crm-muted mt-2 m-0">
            Channel rules, tier pools, shifts, and per-agent caps live in the detailed editor until A3
            drag-and-drop ships.
          </p>
          <Link href="/admin/users" className="mt-3 inline-block font-semibold text-[var(--crm-accent)]">
            Open legacy agent settings →
          </Link>
        </section>
      </aside>
    </div>
  );
}

function RuleCard({
  order,
  title,
  detail,
  on = true,
}: {
  order: string;
  title: string;
  detail: string;
  on?: boolean;
}) {
  return (
    <section className="crm-card flex flex-wrap items-center gap-3 p-4">
      <span className="crm-muted font-bold" aria-hidden>
        ⋮⋮
      </span>
      <span className="crm-chip bg-[var(--crm-soft)] text-[var(--crm-ink)]">{order}</span>
      <span className="min-w-0 flex-1 text-sm">
        <b>{title}</b>
        <br />
        <span className="crm-muted">{detail}</span>
      </span>
      <span
        className={`crm-chip h-[26px] min-h-0 ${
          on ? "bg-[#e3f4f2] text-[var(--crm-success)]" : "bg-[#f1f4f7] text-[var(--crm-ink-muted)]"
        }`}
      >
        {on ? "● On" : "Off"}
      </span>
    </section>
  );
}