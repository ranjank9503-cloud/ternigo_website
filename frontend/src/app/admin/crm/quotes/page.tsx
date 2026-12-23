"use client";

import CrmPage from "@/components/admin/crm/CrmPage";
import CrmQuotesList from "@/components/admin/crm/CrmQuotesList";

export default function CrmQuotesPage() {
  return (
    <CrmPage title="Quotes">
      <CrmQuotesList />
    </CrmPage>
  );
}