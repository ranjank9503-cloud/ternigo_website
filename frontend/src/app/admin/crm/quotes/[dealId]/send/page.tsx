"use client";

import CrmPage from "@/components/admin/crm/CrmPage";
import CrmQuoteSendView from "@/components/admin/crm/CrmQuoteSendView";
import { useParams } from "next/navigation";

export default function CrmQuoteSendPage() {
  const params = useParams();
  const dealId = String(params.dealId ?? "");

  return (
    <CrmPage title="Quote" hideHeader>
      <CrmQuoteSendView dealId={dealId} />
    </CrmPage>
  );
}