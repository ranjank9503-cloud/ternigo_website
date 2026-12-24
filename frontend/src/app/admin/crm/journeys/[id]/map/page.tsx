"use client";

import CrmPage from "@/components/admin/crm/CrmPage";
import CrmLifecycleMapPanel from "@/components/admin/crm/CrmLifecycleMapPanel";
import { useParams } from "next/navigation";

export default function CrmLifecycleMapPage() {
  const params = useParams();
  const id = String(params.id ?? "");

  return (
    <CrmPage title="Lifecycle map" hideHeader>
      <CrmLifecycleMapPanel journeyId={id} />
    </CrmPage>
  );
}