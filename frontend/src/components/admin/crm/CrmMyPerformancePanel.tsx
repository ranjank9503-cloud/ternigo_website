"use client";

import {
  fetchCrmMeAgent,
  fetchCrmMeGamification,
  fetchCrmXpLeaderboard,
  fetchCrmV1Tasks,
  fetchDeals,
  fetchMyDay,
  fetchTravellersList,
} from "@/lib/adminCrmApi";
import { useAdminAccess } from "@/hooks/useAdminAccess";
import { resolveCrmRole } from "@/lib/crm/crmRole";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

export default function CrmMyPerformancePanel() {
  const { profile } = useAdminAccess();
  const role = profile ? resolveCrmRole(profile) : "travel_expert";
  const username = profile?.username ?? "";
  const [error, setError] = useState("");
  const [stats, setStats] = useState({
    overdue: 0,
    dueToday: 0,
    tasksOpen: 0,
    leadsOwned: 0,
    quotesActive: 0,
    won: 0,
    capacity: "",
  });
  const [xp, setXp] = useState<Awaited<ReturnType<typeof fetchCrmMeGamification>> | null>(null);
  const [leaderboard, setLeaderboard] = useState<Awaited<ReturnType<typeof fetchCrmXpLeaderboard>>>(
    [],
  );

  const load = useCallback(() => {
    Promise.all([
      fetchMyDay("me"),
      fetchCrmV1Tasks({ status: "active" }),
      fetchTravellersList("me"),
      fetchDeals(),
      fetchCrmMeAgent().catch(() => null),
      fetchCrmMeGamification().catch(() => null),
      fetchCrmXpLeaderboard(role === "lqe" ? undefined : "team").catch(() => []),
    ])
      .then(([day, tasks, travellers, deals, meAgent, gami, board]) => {
        const myDeals = deals.filter((d) => d.assignedTo === username);
        const activeQuotes = myDeals.filter((d) =>
          ["QUOTE_IN_PROGRESS", "PROPOSAL_SENT", "REVISION_REQUESTED"].includes(d.status),
        ).length;
        const won = myDeals.filter((d) => d.status === "CLOSED_WON").length;
        const cap = meAgent?.agent
          ? `${meAgent.agent.activeLoad ?? 0} / ${meAgent.agent.maxActiveLeads ?? "∞"} leads`
          : "—";
        setStats({
          overdue: day.counts?.overdue ?? 0,
          dueToday: day.counts?.dueToday ?? 0,
          tasksOpen: tasks.length,
          leadsOwned: travellers.length,
          quotesActive: activeQuotes,
          won,
          capacity: cap,
        });
        setXp(gami);
        setLeaderboard(board);
        setError("");
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load."));
  }, [username, role]);

  useEffect(() => {
    load();
  }, [load]);

  const roleLabel =
    role === "lqe"
      ? "Lead Qualification Expert"
      : role === "team_lead"
        ? "Team Lead"
        : role === "admin"
          ? "Admin"
          : "Travel Expert";

  const g = xp?.gamification;
  const inc = xp?.incentives;

  return (
    <div className="flex flex-col gap-5">
      <p className="crm-muted m-0 text-sm">
        {profile?.displayName || username} · {roleLabel}
      </p>

      {error ? <p className="text-sm text-[var(--crm-danger)]">{error}</p> : null}

      {g ? (
        <section className="crm-card flex flex-wrap items-center gap-4 bg-[var(--crm-soft)] p-5">
          <div>
            <p className="crm-muted m-0 text-xs font-bold uppercase">Level {g.level}</p>
            <p className="font-display m-0 text-3xl font-bold">{g.totalXp} XP</p>
            <p className="crm-muted m-0 text-sm">
              {g.xpToNextLevel} XP to next level · {g.streakDays} day streak
              {g.leaderboardRank ? ` · Rank #${g.leaderboardRank}` : ""}
            </p>
          </div>
          {inc ? (
            <div className="ml-auto text-right">
              <p className="crm-muted m-0 text-xs font-bold uppercase">Incentives (month)</p>
              <p className="m-0 text-xl font-bold tabular-nums">₹{inc.earnedMonthInr.toLocaleString("en-IN")}</p>
              <p className="crm-muted m-0 text-xs">
                ₹{inc.waitingTravelInr.toLocaleString("en-IN")} after travel
              </p>
            </div>
          ) : null}
        </section>
      ) : null}

      {leaderboard.length > 0 ? (
        <section className="crm-card p-5">
          <h2 className="font-display m-0 text-lg font-bold">Leaderboard (XP only)</h2>
          <ol className="mt-3 grid gap-2 p-0 pl-5">
            {leaderboard.slice(0, 5).map((row) => (
              <li key={row.username} className="text-sm">
                <b>#{row.rank}</b> {row.displayName} — {row.totalXp} XP · L{row.level}
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Metric label="Overdue follow-ups" value={stats.overdue} tone="danger" />
        <Metric label="Due today" value={stats.dueToday} tone="warning" />
        <Metric label="Open tasks" value={stats.tasksOpen} />
        <Metric label="My travellers" value={stats.leadsOwned} />
        <Metric label="Active quotes" value={stats.quotesActive} />
        <Metric label="Won deals" value={stats.won} />
      </div>

      <section className="crm-card p-5">
        <h2 className="font-display m-0 text-lg font-bold">Capacity</h2>
        <p className="mt-2 text-2xl font-bold tabular-nums">{stats.capacity}</p>
        <Link
          href="/admin/crm/me/availability"
          className="mt-3 inline-block text-sm font-semibold text-[var(--crm-accent)]"
        >
          My availability →
        </Link>
      </section>
    </div>
  );
}

function Metric({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: number;
  tone?: "default" | "warning" | "danger";
}) {
  const border =
    tone === "danger"
      ? "border-[var(--crm-danger)]"
      : tone === "warning"
        ? "border-[var(--crm-warning)]"
        : "";
  return (
    <div className={`crm-card p-4 ${border}`}>
      <span className="crm-muted text-sm font-semibold">{label}</span>
      <p className="font-display m-0 mt-1 text-3xl font-bold tabular-nums">{value}</p>
    </div>
  );
}