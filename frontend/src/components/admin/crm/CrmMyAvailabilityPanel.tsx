"use client";

import {
  fetchCrmAgents,
  fetchCrmMeAgent,
  patchCrmMeAgent,
  type CrmMeAgentRecord,
} from "@/lib/adminCrmApi";
import { useAdminAccess } from "@/hooks/useAdminAccess";
import { resolveCrmRole } from "@/lib/crm/crmRole";
import { useCallback, useEffect, useMemo, useState } from "react";

function isOoo(agent: CrmMeAgentRecord, now = new Date()) {
  if (!agent.oooFrom || !agent.oooTo) return false;
  const from = new Date(agent.oooFrom);
  const to = new Date(agent.oooTo);
  return now >= from && now <= to;
}

function toDateInput(iso: string | null | undefined) {
  if (!iso) return "";
  return new Date(iso).toISOString().slice(0, 10);
}

export default function CrmMyAvailabilityPanel() {
  const { profile } = useAdminAccess();
  const role = profile ? resolveCrmRole(profile) : "travel_expert";
  const [agent, setAgent] = useState<CrmMeAgentRecord | null>(null);
  const [buddies, setBuddies] = useState<{ id: string; displayName: string }[]>([]);
  const [oooFrom, setOooFrom] = useState("");
  const [oooTo, setOooTo] = useState("");
  const [backupId, setBackupId] = useState("");
  const [shiftStart, setShiftStart] = useState("");
  const [shiftEnd, setShiftEnd] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    Promise.all([fetchCrmMeAgent(), fetchCrmAgents()])
      .then(([me, agents]) => {
        const a = me.agent;
        setAgent(a);
        setOooFrom(toDateInput(a.oooFrom));
        setOooTo(toDateInput(a.oooTo));
        setBackupId(a.backupAgentId ?? "");
        setShiftStart(a.shiftStart || a.effectiveShiftStart || "");
        setShiftEnd(a.shiftEnd || a.effectiveShiftEnd || "");
        setBuddies(
          agents
            .filter((x) => !x.isTeamLead && x.id !== a.id)
            .map((x) => ({ id: x.id, displayName: x.displayName })),
        );
        setError("");
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load."))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const statusLabel = useMemo(() => {
    if (!agent) return "—";
    if (isOoo(agent)) return "Out of office";
    return "Available";
  }, [agent]);

  async function saveLeave() {
    setError("");
    setSaved("");
    try {
      const result = await patchCrmMeAgent({
        oooFrom: oooFrom ? new Date(`${oooFrom}T00:00:00`).toISOString() : null,
        oooTo: oooTo ? new Date(`${oooTo}T23:59:59`).toISOString() : null,
        backupAgentId: backupId,
        shiftStart,
        shiftEnd,
      });
      setAgent(result.agent);
      setSaved("Saved availability.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save.");
    }
  }

  async function clearOoo() {
    setOooFrom("");
    setOooTo("");
    try {
      const result = await patchCrmMeAgent({
        oooFrom: null,
        oooTo: null,
      });
      setAgent(result.agent);
      setSaved("Cleared out-of-office.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not clear.");
    }
  }

  if (loading) {
    return <p className="crm-muted text-sm">Loading availability…</p>;
  }

  return (
    <div className="flex flex-col gap-5">
      <div>
        <p className="crm-muted m-0 text-sm">
          {profile?.displayName || profile?.username} ·{" "}
          {role === "lqe"
            ? "Lead Qualification Expert"
            : role === "team_lead"
              ? "Team Lead"
              : role === "admin"
                ? "Admin"
                : "Travel Expert"}
        </p>
      </div>

      <section className="crm-card flex flex-col gap-3.5 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="m-0 text-base font-bold">Right now</h2>
          <span className="crm-muted text-[13px]">
            Shift {agent?.effectiveShiftStart ?? "09:00"}–{agent?.effectiveShiftEnd ?? "21:00"}{" "}
            · {agent?.effectiveTimezone ?? "Asia/Kolkata"}
          </span>
        </div>
        <StatusChip
          tone={statusLabel === "Available" ? "ok" : "away"}
          label={statusLabel === "Available" ? "✓ Available" : statusLabel}
        />
        <p className="crm-muted m-0 text-[13px] leading-relaxed">
          Out-of-office dates pause new lead assignment. Follow-up SLAs and tasks still apply unless
          a buddy is set in admin assignment settings.
        </p>
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="crm-card flex flex-col gap-3.5 p-6">
          <h2 className="font-display m-0 text-lg font-bold">Out of office</h2>
          <StatusChip tone="planned" label="Planned leave" />
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm font-semibold">
              From
              <input
                type="date"
                value={oooFrom}
                onChange={(e) => setOooFrom(e.target.value)}
                className="h-11 rounded-xl border border-[var(--crm-line-strong)] px-3 font-normal"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm font-semibold">
              To
              <input
                type="date"
                value={oooTo}
                onChange={(e) => setOooTo(e.target.value)}
                className="h-11 rounded-xl border border-[var(--crm-line-strong)] px-3 font-normal"
              />
            </label>
          </div>
          <label className="flex flex-col gap-1 text-sm font-semibold">
            Buddy (backup agent id)
            <select
              value={backupId}
              onChange={(e) => setBackupId(e.target.value)}
              className="h-11 rounded-xl border border-[var(--crm-line-strong)] px-3 font-normal"
            >
              <option value="">— None —</option>
              {buddies.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.displayName} ({b.id})
                </option>
              ))}
            </select>
          </label>
          <StatusChip tone="planned" label="Shift override (optional)" />
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm font-semibold">
              Shift start
              <input
                type="time"
                value={shiftStart}
                onChange={(e) => setShiftStart(e.target.value)}
                className="h-11 rounded-xl border border-[var(--crm-line-strong)] px-3 font-normal"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm font-semibold">
              Shift end
              <input
                type="time"
                value={shiftEnd}
                onChange={(e) => setShiftEnd(e.target.value)}
                className="h-11 rounded-xl border border-[var(--crm-line-strong)] px-3 font-normal"
              />
            </label>
          </div>
          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <button type="button" className="crm-btn-quiet text-sm" onClick={() => void clearOoo()}>
              Clear OOO
            </button>
            <button type="button" className="crm-btn-primary text-sm" onClick={() => void saveLeave()}>
              Save
            </button>
          </div>
        </section>

        <section className="crm-card flex flex-col gap-3.5 p-5">
          <h2 className="m-0 text-base font-bold">Working pattern</h2>
          <table className="w-full text-sm">
            <tbody>
              <tr className="border-b border-[var(--crm-line)]">
                <td className="crm-muted py-2">Capacity</td>
                <td className="py-2">
                  <b>
                    {agent?.activeLoad ?? 0} / {agent?.maxActiveLeads ?? "∞"}
                  </b>{" "}
                  open leads
                </td>
              </tr>
              <tr className="border-b border-[var(--crm-line)]">
                <td className="crm-muted py-2">Auto-assign</td>
                <td className="py-2">
                  {agent?.autoAssignEnabled === false ? "Paused for you" : "On"}
                </td>
              </tr>
              <tr>
                <td className="crm-muted py-2">Backup</td>
                <td className="py-2">{agent?.backupAgentId || "Not set"}</td>
              </tr>
            </tbody>
          </table>
          <p className="crm-muted m-0 text-[13px]">
            Org leave rules live under Settings → Availability (AU6). Calendar sync and handoff
            preview — next pass. OOO dates pause streaks when that policy is enabled.
          </p>
        </section>
      </div>

      {error ? <p className="text-sm text-[var(--crm-danger)]">{error}</p> : null}
      {saved ? <p className="text-sm text-[var(--crm-success)]">{saved}</p> : null}
    </div>
  );
}

function StatusChip({ label, tone }: { label: string; tone: "ok" | "away" | "planned" }) {
  const cls =
    tone === "ok"
      ? "bg-[var(--crm-success)] text-white"
      : tone === "away"
        ? "bg-[#fdecea] text-[var(--crm-danger)]"
        : "bg-[var(--crm-ink)] text-white";
  return (
    <span className={`inline-flex h-9 items-center rounded-full px-4 text-sm font-semibold ${cls}`}>
      {label}
    </span>
  );
}