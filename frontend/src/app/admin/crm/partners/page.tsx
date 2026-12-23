"use client";

import CrmPage from "@/components/admin/crm/CrmPage";
import CrmPartnerFormDrawer from "@/components/admin/crm/CrmPartnerFormDrawer";
import CrmPartnersDirectory from "@/components/admin/crm/CrmPartnersDirectory";
import { useState } from "react";

export default function CrmPartnersPage() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  return (
    <CrmPage
      title="Travel partners"
      description="Hotels, local experts and transport we trust with our travellers"
      actions={
        <button
          type="button"
          className="crm-btn-primary"
          onClick={() => setDrawerOpen(true)}
        >
          + Add travel partner
        </button>
      }
    >
      <CrmPartnersDirectory refreshKey={refreshKey} onRequestAdd={() => setDrawerOpen(true)} />
      <CrmPartnerFormDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onCreated={() => setRefreshKey((k) => k + 1)}
      />
    </CrmPage>
  );
}