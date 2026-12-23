"use client";

import CrmAssignmentRulesPanel from "@/components/admin/crm/CrmAssignmentRulesPanel";
import CrmPage from "@/components/admin/crm/CrmPage";

export default function CrmAssignmentSettingsPage() {
  return (
    <CrmPage
      title="Assignment rules"
      description="Checked top to bottom. The first rule that matches assigns the lead."
    >
      <CrmAssignmentRulesPanel />
    </CrmPage>
  );
}