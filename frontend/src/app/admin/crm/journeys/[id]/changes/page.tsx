"use client";

import CrmJourneyChangesWorkspace from "@/components/admin/crm/CrmJourneyChangesWorkspace";
import CrmPage from "@/components/admin/crm/CrmPage";
import { fetchJourneyById } from "@/lib/adminCrmApi";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

export default function JourneyChangesPage() {
  const params = useParams();
  const id = String(params.id ?? "");
  const [dealId, setDealId] = useState<string | null>(null);

  useEffect(() => {
    fetchJourneyById(id)
      .then((j) => setDealId(j.legacyDealId ?? null))
      .catch(() => setDealId(null));
  }, [id]);

  return (
    <CrmPage title="Changes" hideHeader>
      <CrmJourneyChangesWorkspace journeyId={id} dealId={dealId} />
    </CrmPage>
  );
}