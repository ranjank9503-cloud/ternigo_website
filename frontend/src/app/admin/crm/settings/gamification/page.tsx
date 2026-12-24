"use client";

import CrmPage from "@/components/admin/crm/CrmPage";
import {
  fetchGamificationRules,
  fetchRewardRedemptions,
  patchGamificationRules,
  patchRewardRedemption,
  type CrmRewardRedemption,
} from "@/lib/adminCrmApi";
import Link from "next/link";
import { useEffect, useState } from "react";

type RewardRow = {
  id: string;
  title: string;
  description: string;
  xpCost: number;
  active: boolean;
};

export default function CrmGamificationSettingsPage() {
  const [rulesJson, setRulesJson] = useState("");
  const [rewards, setRewards] = useState<RewardRow[]>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [redemptions, setRedemptions] = useState<CrmRewardRedemption[]>([]);
  const [redemptionBusy, setRedemptionBusy] = useState("");

  function loadRedemptions() {
    fetchRewardRedemptions("requested")
      .then(setRedemptions)
      .catch(() => setRedemptions([]));
  }

  useEffect(() => {
    loadRedemptions();
    fetchGamificationRules()
      .then((rules) => {
        setRulesJson(JSON.stringify(rules, null, 2));
        const rows = Array.isArray(rules.rewards) ? rules.rewards : [];
        setRewards(
          rows.map((r: Record<string, unknown>) => ({
            id: String(r.id ?? ""),
            title: String(r.title ?? ""),
            description: String(r.description ?? ""),
            xpCost: Number(r.xpCost ?? 0),
            active: r.active !== false,
          })),
        );
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load."));
  }, []);

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const body = JSON.parse(rulesJson) as Record<string, unknown>;
      body.rewards = rewards;
      const saved = await patchGamificationRules(body);
      setRulesJson(JSON.stringify(saved.rules, null, 2));
      setMessage("G4 rules saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <CrmPage
      title="Goals & recognition"
      description="G4 · XP rules, rewards store catalogue (G5 redeem on R4 dashboard)."
    >
      <p className="mb-4 flex flex-wrap gap-4 text-sm">
        <Link href="/admin/crm/settings/gamification/options" className="font-semibold text-[var(--crm-accent)]">
          G3 · Options catalogue →
        </Link>
        <Link href="/admin/crm/settings/automations" className="font-semibold text-[var(--crm-accent)]">
          ← Settings
        </Link>
        {" · "}
        <Link href="/admin/crm/me/performance" className="font-semibold text-[var(--crm-accent)]">
          Preview on My performance
        </Link>
      </p>
      {error ? <p className="text-sm text-[var(--crm-danger)]">{error}</p> : null}
      {message ? <p className="text-sm text-[var(--crm-accent)]">{message}</p> : null}

      <section className="crm-card mb-4 max-w-4xl overflow-hidden p-0">
        <div className="border-b border-[var(--crm-line)] px-6 py-4">
          <h2 className="font-display m-0 text-lg font-bold">Redemption fulfilment (G5)</h2>
          <p className="crm-muted m-0 mt-1 text-sm">
            Ops fulfils vouchers within 48h · cancel restores XP to the agent.
          </p>
        </div>
        {redemptions.length === 0 ? (
          <p className="crm-muted m-0 px-6 py-4 text-sm">No pending redemptions.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="crm-muted border-b border-[var(--crm-line)]">
                <th className="px-6 py-2 font-semibold">Agent</th>
                <th className="py-2 font-semibold">Reward</th>
                <th className="py-2 font-semibold">XP</th>
                <th className="py-2 pr-6 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {redemptions.map((r) => (
                <tr key={r.id} className="border-b border-[var(--crm-line)] last:border-0">
                  <td className="px-6 py-3">
                    <b>{r.displayName}</b>
                    <div className="crm-muted text-xs">{new Date(r.createdAt).toLocaleString()}</div>
                  </td>
                  <td className="py-3">{r.rewardTitle}</td>
                  <td className="py-3">{r.xpSpent}</td>
                  <td className="py-3 pr-6">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        className="crm-btn-primary text-xs"
                        disabled={redemptionBusy === r.id}
                        onClick={async () => {
                          setRedemptionBusy(r.id);
                          try {
                            await patchRewardRedemption(r.id, { status: "fulfilled" });
                            loadRedemptions();
                          } finally {
                            setRedemptionBusy("");
                          }
                        }}
                      >
                        Fulfilled
                      </button>
                      <button
                        type="button"
                        className="crm-btn-quiet text-xs"
                        disabled={redemptionBusy === r.id}
                        onClick={async () => {
                          if (!window.confirm("Cancel and refund XP to agent?")) return;
                          setRedemptionBusy(r.id);
                          try {
                            await patchRewardRedemption(r.id, { status: "cancelled" });
                            loadRedemptions();
                          } finally {
                            setRedemptionBusy("");
                          }
                        }}
                      >
                        Cancel
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="crm-card mb-4 max-w-3xl space-y-3 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display m-0 text-lg font-bold">Rewards store (G5)</h2>
          <button
            type="button"
            className="crm-btn-quiet text-sm"
            onClick={() =>
              setRewards((prev) => [
                ...prev,
                {
                  id: `reward_${Date.now()}`,
                  title: "New reward",
                  description: "",
                  xpCost: 100,
                  active: true,
                },
              ])
            }
          >
            + Add reward
          </button>
        </div>
        {rewards.length === 0 ? (
          <p className="crm-muted m-0 text-sm">No rewards yet — staff redeem with XP on the R4 dashboard.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="crm-muted border-b border-[var(--crm-line)]">
                <th className="py-2 font-semibold">Title</th>
                <th className="py-2 font-semibold">XP cost</th>
                <th className="py-2 font-semibold">Active</th>
              </tr>
            </thead>
            <tbody>
              {rewards.map((r, idx) => (
                <tr key={r.id || idx} className="border-b border-[var(--crm-line)] last:border-0">
                  <td className="py-2 pr-2">
                    <input
                      className="crm-input mb-1 w-full text-sm"
                      value={r.title}
                      onChange={(e) => {
                        const v = e.target.value;
                        setRewards((rows) =>
                          rows.map((row, i) => (i === idx ? { ...row, title: v } : row)),
                        );
                      }}
                    />
                    <input
                      className="crm-input w-full text-xs"
                      value={r.description}
                      placeholder="Description"
                      onChange={(e) => {
                        const v = e.target.value;
                        setRewards((rows) =>
                          rows.map((row, i) => (i === idx ? { ...row, description: v } : row)),
                        );
                      }}
                    />
                  </td>
                  <td className="py-2 align-top">
                    <input
                      type="number"
                      min={1}
                      className="crm-input w-24 text-sm"
                      value={r.xpCost}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        setRewards((rows) =>
                          rows.map((row, i) => (i === idx ? { ...row, xpCost: v } : row)),
                        );
                      }}
                    />
                  </td>
                  <td className="py-2 align-top">
                    <input
                      type="checkbox"
                      checked={r.active}
                      onChange={(e) => {
                        const v = e.target.checked;
                        setRewards((rows) =>
                          rows.map((row, i) => (i === idx ? { ...row, active: v } : row)),
                        );
                      }}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <form onSubmit={onSave} className="crm-card max-w-2xl space-y-4 p-6">
        <p className="crm-muted m-0 text-sm">
          Leaderboard shows XP only — never incentive amounts (PRD §13).
        </p>
        <textarea
          className="crm-input min-h-[360px] w-full font-mono text-xs"
          value={rulesJson}
          onChange={(e) => setRulesJson(e.target.value)}
          spellCheck={false}
        />
        <button type="submit" className="crm-btn-primary text-sm" disabled={busy}>
          Save rules
        </button>
      </form>
    </CrmPage>
  );
}