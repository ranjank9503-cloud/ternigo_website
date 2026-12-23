"use client";

import { CrmTableRowsSkeleton } from "@/components/admin/crm/fm0/CrmLoading";
import CrmDealTaskList from "@/components/admin/crm/CrmDealTaskList";
import CrmNewTaskDrawer from "@/components/admin/crm/CrmNewTaskDrawer";
import CrmPage from "@/components/admin/crm/CrmPage";
import CrmTasksWorkspace from "@/components/admin/crm/CrmTasksWorkspace";
import { fetchCrmV1Tasks, fetchDealTasks } from "@/lib/adminCrmApi";
import { resolveCrmRole } from "@/lib/crm/crmRole";
import { useAdminAccess } from "@/hooks/useAdminAccess";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";

function CrmTasksContent() {
  const searchParams = useSearchParams();
  const overdueOnly = searchParams.get("overdue") === "1";
  const { profile } = useAdminAccess();
  const role = profile ? resolveCrmRole(profile) : "travel_expert";
  const canTeamScope = role === "admin" || role === "team_lead";

  const [scope, setScope] = useState<"me" | "team">("me");
  const [v1Tasks, setV1Tasks] = useState<Awaited<ReturnType<typeof fetchCrmV1Tasks>>>([]);
  const [dealTasks, setDealTasks] = useState<Awaited<ReturnType<typeof fetchDealTasks>>>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [taskDrawer, setTaskDrawer] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const [v1Res, dealsRes] = await Promise.allSettled([
      fetchCrmV1Tasks({
        overdue: overdueOnly,
        status: "active",
        scope: canTeamScope ? scope : "me",
      }),
      fetchDealTasks({ overdue: overdueOnly }),
    ]);
    setV1Tasks(v1Res.status === "fulfilled" ? v1Res.value : []);
    setDealTasks(dealsRes.status === "fulfilled" ? dealsRes.value : []);
    const failed = [v1Res, dealsRes].find((r) => r.status === "rejected");
    if (failed?.status === "rejected") {
      const reason = failed.reason;
      setError(reason instanceof Error ? reason.message : "Some task feeds failed to load.");
    }
    setLoading(false);
  }, [overdueOnly, scope, canTeamScope]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <CrmPage
      title="Tasks"
      actions={
        <button type="button" className="crm-btn-quiet text-sm" onClick={() => setTaskDrawer(true)}>
          + New task
        </button>
      }
    >
      <CrmNewTaskDrawer open={taskDrawer} onClose={() => setTaskDrawer(false)} onCreated={load} />

      {error ? <p className="text-sm text-[var(--crm-danger)]">{error}</p> : null}
      {loading ? (
        <CrmTableRowsSkeleton rows={6} />
      ) : (
        <CrmTasksWorkspace
          tasks={v1Tasks}
          overdueOnly={overdueOnly}
          scope={scope}
          onScopeChange={setScope}
          canTeamScope={canTeamScope}
          onRefresh={load}
        />
      )}

      {dealTasks.length > 0 ? (
        <details className="crm-card mt-8 px-4 py-3">
          <summary className="cursor-pointer text-sm font-bold text-[var(--crm-ink)]">
            Legacy deal follow-ups ({dealTasks.length})
          </summary>
          <div className="mt-3">
            <CrmDealTaskList tasks={dealTasks} />
          </div>
        </details>
      ) : null}
    </CrmPage>
  );
}

export default function CrmTasksPage() {
  return (
    <Suspense fallback={<CrmTableRowsSkeleton rows={4} />}>
      <CrmTasksContent />
    </Suspense>
  );
}