"use client";

import { CrmBoardColumnsSkeleton } from "@/components/admin/crm/fm0/CrmLoading";
import CrmLeadsBoard from "@/components/admin/crm/CrmLeadsBoard";
import CrmLeadsViewToggle from "@/components/admin/crm/CrmLeadsViewToggle";
import CrmPage from "@/components/admin/crm/CrmPage";
import { fetchCrmPipeline, fetchTravellersList } from "@/lib/adminCrmApi";
import { resolveCrmRole } from "@/lib/crm/crmRole";
import { useCrmTravellerListScope } from "@/lib/crm/useCrmTravellerListScope";
import { useAdminAccess } from "@/hooks/useAdminAccess";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

export default function CrmLeadsBoardPage() {
  const { profile, ready } = useAdminAccess();
  const role = profile ? resolveCrmRole(profile) : "travel_expert";
  const canTeam = role === "admin" || role === "team_lead";
  const [scope, setScope] = useCrmTravellerListScope(canTeam, ready);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [travellers, setTravellers] = useState<Awaited<ReturnType<typeof fetchTravellersList>>>(
    [],
  );
  const [pipeline, setPipeline] = useState<Awaited<ReturnType<typeof fetchCrmPipeline>> | null>(
    null,
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setTravellers(await fetchTravellersList(scope));
    } catch (err) {
      setTravellers([]);
      setPipeline(null);
      setError(err instanceof Error ? err.message : "Failed to load.");
      setLoading(false);
      return;
    }
    try {
      setPipeline(await fetchCrmPipeline());
    } catch (err) {
      setPipeline(null);
      setError(err instanceof Error ? err.message : "Pipeline settings failed to load.");
    } finally {
      setLoading(false);
    }
  }, [scope]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <CrmPage
      title="Leads"
      description="Board by pipeline status — drag between columns to log a disposition."
      actions={
        <div className="flex flex-wrap items-center gap-2">
          {canTeam ? (
            <div className="crm-segmented" role="group" aria-label="Scope">
              <button type="button" aria-pressed={scope === "me"} onClick={() => setScope("me")}>
                Me
              </button>
              <button type="button" aria-pressed={scope === "team"} onClick={() => setScope("team")}>
                Team
              </button>
            </div>
          ) : null}
          <CrmLeadsViewToggle active="board" />
          <Link href="/admin/crm/leads/new" className="crm-btn-primary text-sm">
            + New lead
          </Link>
          <button type="button" className="crm-btn-quiet text-sm" onClick={load} disabled={loading}>
            Refresh
          </button>
        </div>
      }
    >
      {error ? <p className="text-sm text-[var(--crm-danger)]">{error}</p> : null}
      {loading || !pipeline ? (
        <CrmBoardColumnsSkeleton columns={pipeline?.stages?.length ?? 6} />
      ) : (
        <CrmLeadsBoard travellers={travellers} pipeline={pipeline} onRefresh={load} />
      )}
    </CrmPage>
  );
}