"use client";

import CrmAdminDashboard from "@/components/admin/crm/CrmAdminDashboard";
import CrmPage from "@/components/admin/crm/CrmPage";
import CrmLqeDashboard from "@/components/admin/crm/CrmLqeDashboard";
import CrmRoleDashboard from "@/components/admin/crm/CrmRoleDashboard";
import CrmTeamLeadDashboard from "@/components/admin/crm/CrmTeamLeadDashboard";
import { useAdminAccess } from "@/hooks/useAdminAccess";
import { resolveCrmRole } from "@/lib/crm/crmRole";
export default function CrmDashboardPage() {
  const { profile } = useAdminAccess();
  const role = profile ? resolveCrmRole(profile) : "travel_expert";

  if (role === "lqe") {
    return (
      <CrmPage title="Qualification dashboard" description="R3 · LQE queues and handoff readiness.">
        <CrmLqeDashboard />
      </CrmPage>
    );
  }

  if (role === "admin") {
    return (
      <CrmPage
        title="Dashboard"
        description="R1 · Company-wide KPIs, capacity, and pipeline health."
      >
        <CrmAdminDashboard />
      </CrmPage>
    );
  }

  if (role === "team_lead") {
    return (
      <CrmPage title="Team dashboard" description="R2 · Decisions, pipeline, and team KPIs.">
        <CrmTeamLeadDashboard />
      </CrmPage>
    );
  }

  return (
    <CrmPage title="Dashboard" description="Qualified leads, quotes, and bookings (R4).">
      <CrmRoleDashboard />
    </CrmPage>
  );
}