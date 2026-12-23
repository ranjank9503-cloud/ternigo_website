"use client";

import CrmAdminUsersPanel from "@/components/admin/crm/CrmAdminUsersPanel";
import CrmInviteUserDrawer from "@/components/admin/crm/CrmInviteUserDrawer";
import CrmPage from "@/components/admin/crm/CrmPage";
import { useState } from "react";

export default function CrmAdminUsersSettingsPage() {
  const [inviteOpen, setInviteOpen] = useState(false);
  const [panelKey, setPanelKey] = useState(0);

  return (
    <>
      <CrmPage
        title="Users, roles & teams"
        actions={
          <button type="button" className="crm-btn-primary" onClick={() => setInviteOpen(true)}>
            + Invite user
          </button>
        }
      >
        <CrmAdminUsersPanel key={panelKey} />
      </CrmPage>
      <CrmInviteUserDrawer
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        onCreated={() => setPanelKey((k) => k + 1)}
      />
    </>
  );
}