"use client";

import { fetchCrmMeGamification, redeemCrmReward } from "@/lib/adminCrmApi";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

type Reward = {
  id: string;
  title: string;
  description?: string;
  xpCost: number;
  active?: boolean;
};

export default function CrmGamificationStrip() {
  const [gami, setGami] = useState<Awaited<ReturnType<typeof fetchCrmMeGamification>> | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");

  const load = useCallback(() => {
    fetchCrmMeGamification()
      .then((d) => {
        setGami(d);
        setError("");
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load XP."));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const g = gami?.gamification;
  const rewards = (gami?.rewards ?? []).filter((r: Reward) => r.active !== false);

  async function onRedeem(rewardId: string) {
    setBusyId(rewardId);
    setMessage("");
    setError("");
    try {
      await redeemCrmReward(rewardId);
      setMessage("Redemption requested — ops will confirm.");
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Redeem failed.");
    } finally {
      setBusyId("");
    }
  }

  if (!g) return null;

  const step = 100;
  const levelFloor = Math.max(0, (g.level - 1) * (g.level - 1) * step);
  const levelCeil = g.level * g.level * step;
  const span = Math.max(1, levelCeil - levelFloor);
  const progress = Math.round(((g.totalXp - levelFloor) / span) * 100);

  return (
    <section className="crm-card flex flex-wrap items-center gap-4 bg-[var(--crm-soft)] p-4">
      <div className="min-w-[160px] flex-1">
        <p className="crm-muted m-0 text-xs font-bold uppercase">Level {g.level}</p>
        <p className="font-display m-0 text-xl font-bold">{g.totalXp} XP</p>
        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[var(--crm-surface-soft)]">
          <div className="h-full bg-[var(--crm-ink)]" style={{ width: `${Math.min(100, progress)}%` }} />
        </div>
      </div>
      {g.leaderboardRank != null ? (
        <span className="crm-muted text-sm">
          Rank <b className="text-[var(--crm-ink)]">#{g.leaderboardRank}</b>
        </span>
      ) : null}
      {g.streakDays > 0 ? (
        <span className="crm-muted text-sm">
          Streak <b className="text-[var(--crm-ink)]">{g.streakDays}d</b>
        </span>
      ) : null}
      {rewards.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {rewards.slice(0, 2).map((r: Reward) => (
            <button
              key={r.id}
              type="button"
              disabled={busyId === r.id || g.totalXp < r.xpCost}
              className="crm-btn-quiet text-xs"
              onClick={() => onRedeem(r.id)}
            >
              {r.title} · {r.xpCost} XP
            </button>
          ))}
        </div>
      ) : null}
      <Link
        href="/admin/crm/me/performance"
        className="ml-auto text-sm font-semibold text-[var(--crm-accent)]"
      >
        My performance →
      </Link>
      {message ? <p className="m-0 w-full text-xs text-[var(--crm-success)]">{message}</p> : null}
      {error ? <p className="m-0 w-full text-xs text-[var(--crm-danger)]">{error}</p> : null}
    </section>
  );
}