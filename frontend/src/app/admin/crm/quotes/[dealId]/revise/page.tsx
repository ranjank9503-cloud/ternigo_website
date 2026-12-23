"use client";

import CrmPage from "@/components/admin/crm/CrmPage";
import CrmQuoteReviseView from "@/components/admin/crm/CrmQuoteReviseView";
import { useParams } from "next/navigation";

export default function CrmQuoteRevisePage() {
  const params = useParams();
  const dealId = String(params.dealId ?? "");

  return (
    <CrmPage title="Quote" hideHeader>
      <CrmQuoteReviseView dealId={dealId} />
    </CrmPage>
  );
}