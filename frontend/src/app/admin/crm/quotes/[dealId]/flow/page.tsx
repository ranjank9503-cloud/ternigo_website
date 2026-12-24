"use client";

import CrmPage from "@/components/admin/crm/CrmPage";
import CrmQuoteFlowPanel from "@/components/admin/crm/CrmQuoteFlowPanel";
import { useParams } from "next/navigation";

export default function CrmQuoteFlowPage() {
  const params = useParams();
  const dealId = String(params.dealId ?? "");

  return (
    <CrmPage title="Quote flow" hideHeader>
      <CrmQuoteFlowPanel dealId={dealId} />
    </CrmPage>
  );
}