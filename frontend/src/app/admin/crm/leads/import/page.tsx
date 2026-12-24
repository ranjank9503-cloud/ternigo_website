"use client";

import CrmLeadImportWizard from "@/components/admin/crm/CrmLeadImportWizard";
import CrmPage from "@/components/admin/crm/CrmPage";
import Link from "next/link";

export default function CrmLeadImportPage() {
  return (
    <CrmPage
      title="Import leads"
      description="Bulk create leads from Excel, CSV, or Google Sheets with column mapping."
      actions={
        <Link href="/admin/crm/leads" className="crm-btn-quiet text-sm no-underline">
          ← Leads list
        </Link>
      }
    >
      <CrmLeadImportWizard />
    </CrmPage>
  );
}