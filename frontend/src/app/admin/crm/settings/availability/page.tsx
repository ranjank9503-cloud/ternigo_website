"use client";

import CrmLeaveAdminPanel from "@/components/admin/crm/CrmLeaveAdminPanel";
import CrmPage from "@/components/admin/crm/CrmPage";

export default function CrmAvailabilityAdminPage() {
  return (
    <CrmPage
      title="Availability & leave"
      description="AU6 · Org-wide leave policy. Experts use My availability (AU7) for OOO dates."
    >
      <CrmLeaveAdminPanel />
    </CrmPage>
  );
}