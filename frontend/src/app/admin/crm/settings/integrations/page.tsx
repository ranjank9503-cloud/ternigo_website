"use client";

import CrmIntegrationsSettingsPanel from "@/components/admin/crm/CrmIntegrationsSettingsPanel";
import CrmPage from "@/components/admin/crm/CrmPage";

export default function CrmIntegrationsSettingsPage() {
  return (
    <CrmPage
      title="Integrations & channels"
      description="AU10 · WhatsApp, email, payments, and cron health at a glance."
    >
      <CrmIntegrationsSettingsPanel />
    </CrmPage>
  );
}