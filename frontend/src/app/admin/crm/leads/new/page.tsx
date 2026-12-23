"use client";

import CrmNewLeadQuickForm from "@/components/admin/crm/CrmNewLeadQuickForm";
import CrmPage from "@/components/admin/crm/CrmPage";
import { useRouter } from "next/navigation";

export default function CrmCreateLeadPage() {
  const router = useRouter();

  return (
    <CrmPage
      title="New lead"
      description="Starts as Pre-qualified · Untouched. Use the same form as + New lead in the top bar."
    >
      <div className="max-w-[520px] rounded-xl border border-[var(--crm-line)] bg-[var(--crm-raised)] p-5 shadow-sm">
        <CrmNewLeadQuickForm
          onCreated={(travellerId) => router.push(`/admin/crm/leads/${travellerId}`)}
        />
      </div>
    </CrmPage>
  );
}