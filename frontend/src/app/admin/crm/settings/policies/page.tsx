"use client";

import CrmPoliciesSettingsPanel from "@/components/admin/crm/CrmPoliciesSettingsPanel";
import CrmPage from "@/components/admin/crm/CrmPage";

export default function CrmPoliciesSettingsPage() {
  return (
    <CrmPage
      title="Policies & documents"
      description="AU9 · Payment, cancellation, and approval rules automations follow."
    >
      <CrmPoliciesSettingsPanel />
    </CrmPage>
  );
}