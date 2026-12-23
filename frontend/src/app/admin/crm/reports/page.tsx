"use client";

import CrmPage from "@/components/admin/crm/CrmPage";
import CrmReportsHub from "@/components/admin/crm/CrmReportsHub";

export default function CrmReportsPage() {
  return (
    <CrmPage
      title="Reports"
      description="Pipeline snapshot from deals, travellers, and attribution (R1-lite)."
    >
      <CrmReportsHub />
    </CrmPage>
  );
}