"use client";

import CrmPage from "@/components/admin/crm/CrmPage";
import CrmQuoteCompareView from "@/components/admin/crm/CrmQuoteCompareView";
import { useParams } from "next/navigation";

export default function CrmQuoteComparePage() {
  const params = useParams();
  const dealId = String(params.dealId ?? "");

  return (
    <CrmPage title="Quote" hideHeader>
      <CrmQuoteCompareView dealId={dealId} />
    </CrmPage>
  );
}