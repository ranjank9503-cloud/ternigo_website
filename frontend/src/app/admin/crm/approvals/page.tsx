"use client";

import CrmApprovalsQueue from "@/components/admin/crm/CrmApprovalsQueue";
import CrmPage from "@/components/admin/crm/CrmPage";

export default function CrmApprovalsPage() {
  return (
    <CrmPage
      title="Approvals"
      description="Handoffs, quote revisions, and booking tokens needing a decision."
    >
      <CrmApprovalsQueue />
    </CrmPage>
  );
}