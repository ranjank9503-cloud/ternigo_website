"use client";

import {
  fetchCrmLeaveAdmin,
  saveCrmLeaveAdmin,
  type CrmLeaveAdminConfig,
} from "@/lib/adminCrmApi";
import CrmLeaveRosterPanel from "@/components/admin/crm/CrmLeaveRosterPanel";
import Link from "next/link";
import { useEffect, useState } from "react";

export default function CrmLeaveAdminPanel() {
  const [leave, setLeave] = useState<CrmLeaveAdminConfig | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetchCrmLeaveAdmin()
      .then(setLeave)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load."));
  }, []);

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    if (!leave) return;
    setBusy(true);
    try {
      setLeave(await saveCrmLeaveAdmin(leave));
      setMessage("Leave policy saved.");
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setBusy(false);
    }
  }

  if (!leave) return <p className="crm-muted text-sm">{error || "Loading…"}</p>;

  return (
    <form onSubmit={onSave} className="flex flex-col gap-5">
      <section className="crm-card space-y-4 p-6">
        <h2 className="font-display m-0 text-lg font-bold">AU6 · Team leave rules</h2>
        <label className="block text-sm font-semibold">
          Minimum notice (days)
          <input
            type="number"
            min={0}
            className="crm-input mt-2 w-24"
            value={leave.minNoticeDays}
            onChange={(e) => setLeave({ ...leave, minNoticeDays: Number(e.target.value) || 0 })}
          />
        </label>
        <label className="flex items-start gap-3 text-sm">
          <input
            type="checkbox"
            className="mt-1"
            checked={leave.requireHandoffPreview}
            onChange={(e) => setLeave({ ...leave, requireHandoffPreview: e.target.checked })}
          />
          Require handoff preview before leave starts
        </label>
        <label className="flex items-start gap-3 text-sm">
          <input
            type="checkbox"
            className="mt-1"
            checked={leave.pauseGamificationStreaks}
            onChange={(e) => setLeave({ ...leave, pauseGamificationStreaks: e.target.checked })}
          />
          Pause XP streaks while OOO (per agent dates)
        </label>
        <label className="block text-sm font-semibold">
          On-call fallback when travelling issues escalate
          <select
            className="crm-input mt-2 w-full max-w-xs"
            value={leave.onCallFallback}
            onChange={(e) => setLeave({ ...leave, onCallFallback: e.target.value })}
          >
            <option value="team_lead">Team Lead</option>
            <option value="admin">Admin</option>
          </select>
        </label>
      </section>

      <CrmLeaveRosterPanel />

      <p className="crm-muted m-0 text-sm">
        Experts request leave on{" "}
        <Link href="/admin/crm/me/availability" className="font-semibold text-[var(--crm-accent)]">
          My availability (AU7)
        </Link>
        . Per-agent shifts and backup are edited on user/agent rows.
      </p>

      {error ? <p className="text-sm text-[var(--crm-danger)]">{error}</p> : null}
      {message ? <p className="text-sm text-[var(--crm-accent)]">{message}</p> : null}
      <button type="submit" className="crm-btn-primary w-fit text-sm" disabled={busy}>
        Save policy
      </button>
    </form>
  );
}