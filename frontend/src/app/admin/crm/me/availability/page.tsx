"use client";

import CrmMyAvailabilityPanel from "@/components/admin/crm/CrmMyAvailabilityPanel";
import CrmPage from "@/components/admin/crm/CrmPage";

export default function CrmMyAvailabilityPage() {
  return (
    <CrmPage
      title="My availability"
      description="Shift, out-of-office, and capacity (AU7) — backed by your CRM agent row."
    >
      <CrmMyAvailabilityPanel />
    </CrmPage>
  );
}