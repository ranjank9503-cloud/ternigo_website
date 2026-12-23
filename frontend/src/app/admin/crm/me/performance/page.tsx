"use client";

import CrmMyPerformancePanel from "@/components/admin/crm/CrmMyPerformancePanel";
import CrmPage from "@/components/admin/crm/CrmPage";

export default function CrmPerformancePage() {
  return (
    <CrmPage
      title="My performance"
      description="G1/G2 · XP, streaks, leaderboard (no money), and incentive earnings."
    >
      <CrmMyPerformancePanel />
    </CrmPage>
  );
}