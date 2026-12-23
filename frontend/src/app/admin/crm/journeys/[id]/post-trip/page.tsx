"use client";

import CrmPage from "@/components/admin/crm/CrmPage";
import CrmJourneyPostTripPanel from "@/components/admin/crm/CrmJourneyPostTripPanel";
import { useParams } from "next/navigation";

export default function JourneyPostTripPage() {
  const params = useParams();
  const id = String(params.id ?? "");

  return (
    <CrmPage title="Post-trip" hideHeader>
      <CrmJourneyPostTripPanel journeyId={id} />
    </CrmPage>
  );
}