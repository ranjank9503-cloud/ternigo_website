"use client";

import CrmPage from "@/components/admin/crm/CrmPage";
import CrmJourneyHub from "@/components/admin/crm/CrmJourneyHub";
import { useParams } from "next/navigation";

export default function CrmJourneyHubPage() {
  const params = useParams();
  const id = String(params.id ?? "");

  return (
    <CrmPage title="Journey" hideHeader>
      <CrmJourneyHub journeyId={id} />
    </CrmPage>
  );
}