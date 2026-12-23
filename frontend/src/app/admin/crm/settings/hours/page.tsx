"use client";

import CrmHoursSettingsPanel from "@/components/admin/crm/CrmHoursSettingsPanel";
import CrmPage from "@/components/admin/crm/CrmPage";

export default function CrmHoursSettingsPage() {
  return (
    <CrmPage
      title="Hours & holidays"
      description="AU8 · Timers, assignment, and after-hours automations use this calendar."
    >
      <CrmHoursSettingsPanel />
    </CrmPage>
  );
}