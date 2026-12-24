"use client";

import CrmPage from "@/components/admin/crm/CrmPage";
import Link from "next/link";

const OPTIONS = [
  {
    id: "xp-tasks",
    title: "XP for completed tasks",
    drives: "Closes follow-ups on time",
    abuse: "Marking junk tasks done",
    guard: "Disposition required on follow-ups",
    phase: "Launch",
  },
  {
    id: "streaks",
    title: "Daily contact streaks",
    drives: "Consistent outbound",
    abuse: "Low-quality logs",
    guard: "Minimum note length + channel",
    phase: "Launch",
  },
  {
    id: "leaderboard",
    title: "Team leaderboard (bookings)",
    drives: "Healthy competition",
    abuse: "Cherry-picking leads",
    guard: "Fair assign + SLAs",
    phase: "Phase 2",
  },
  {
    id: "rewards",
    title: "Rewards store (G5)",
    drives: "Redeem XP for perks",
    abuse: "XP farming",
    guard: "Manager approval on redemptions",
    phase: "Live",
  },
];

export default function CrmGamificationOptionsPage() {
  return (
    <CrmPage
      title="Gamification options"
      description="G3 · Catalogue of mechanics — configure live rules under Goals & recognition."
    >
      <p className="mb-4 text-sm">
        <Link href="/admin/crm/settings/gamification" className="font-semibold text-[var(--crm-accent)]">
          ← Admin · Goals & recognition (G4)
        </Link>
      </p>

      <section className="crm-card mb-6 p-5">
        <h2 className="font-display m-0 text-lg font-bold">Four rules every mechanic follows</h2>
        <ul className="crm-muted mt-3 list-disc space-y-2 pl-5 text-sm">
          <li>Transparent — agents see how points are earned.</li>
          <li>Fair — tied to outcomes travellers care about, not vanity metrics.</li>
          <li>Hard to game — dispositions, audits, and manager checks.</li>
          <li>Optional off switch per team in G4 settings.</li>
        </ul>
      </section>

      <div className="crm-card overflow-hidden">
        <table className="w-full min-w-[720px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[var(--crm-line)] text-[13px] font-semibold text-[var(--crm-ink-muted)]">
              <th className="px-5 py-3">Mechanic</th>
              <th className="px-3 py-3">What it drives</th>
              <th className="px-3 py-3">Gaming risk</th>
              <th className="px-3 py-3">How we prevent it</th>
              <th className="px-3 py-3">Phase</th>
            </tr>
          </thead>
          <tbody>
            {OPTIONS.map((row) => (
              <tr key={row.id} className="border-b border-[var(--crm-line)] last:border-0">
                <td className="px-5 py-3 font-bold">{row.title}</td>
                <td className="crm-muted px-3 py-3">{row.drives}</td>
                <td className="crm-muted px-3 py-3">{row.abuse}</td>
                <td className="crm-muted px-3 py-3">{row.guard}</td>
                <td className="px-3 py-3">
                  <span className="crm-chip h-6 min-h-0 bg-[var(--crm-soft)]">{row.phase}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </CrmPage>
  );
}