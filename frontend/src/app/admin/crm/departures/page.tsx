"use client";

import CrmDeparturesBoard from "@/components/admin/crm/CrmDeparturesBoard";
import CrmPage from "@/components/admin/crm/CrmPage";
import { useState } from "react";

function boardSubtitle() {
  const now = new Date();
  const day = now.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });
  return `${day} · every traveller before, during and just after their trip`;
}

export default function CrmDeparturesPage() {
  const [logIssue, setLogIssue] = useState<(() => void) | null>(null);

  return (
    <CrmPage
      title="Departures & travelling"
      description={boardSubtitle()}
      actions={
        <button
          type="button"
          className="crm-btn-primary text-sm"
          disabled={!logIssue}
          onClick={() => logIssue?.()}
        >
          + Log an issue
        </button>
      }
    >
      <CrmDeparturesBoard onRegisterLogIssue={(fn) => setLogIssue(() => fn)} />
    </CrmPage>
  );
}