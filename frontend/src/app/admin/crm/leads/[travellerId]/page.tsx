"use client";

import { CrmProfileHeaderSkeleton } from "@/components/admin/crm/fm0/CrmLoading";
import CrmPage from "@/components/admin/crm/CrmPage";
import CrmTravellerProfileView from "@/components/admin/crm/CrmTravellerProfileView";
import {
  fetchTravellerActivities,
  fetchTravellerById,
  fetchTravellerJourneys,
  fetchTravellerTasks,
  type CrmActivityRecord,
  type CrmJourneyRecord,
  type CrmTaskRecord,
  type CrmTravellerRecord,
} from "@/lib/adminCrmApi";
import { resolveCrmRole } from "@/lib/crm/crmRole";
import { useAdminAccess } from "@/hooks/useAdminAccess";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

export default function CrmTravellerProfilePage() {
  const params = useParams();
  const travellerId = String(params.travellerId ?? "");

  const [traveller, setTraveller] = useState<CrmTravellerRecord | null>(null);
  const [journeys, setJourneys] = useState<CrmJourneyRecord[]>([]);
  const [activities, setActivities] = useState<CrmActivityRecord[]>([]);
  const [tasks, setTasks] = useState<CrmTaskRecord[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const { profile } = useAdminAccess();
  const crmRole = profile ? resolveCrmRole(profile) : "travel_expert";
  const canQualify = crmRole === "lqe" || crmRole === "team_lead" || crmRole === "admin";
  const canPauseAutomations = crmRole === "admin" || crmRole === "team_lead";

  const load = useCallback(async () => {
    if (!travellerId) return;
    setLoading(true);
    setError("");
    try {
      const t = await fetchTravellerById(travellerId);
      setTraveller(t);
    } catch (err) {
      setTraveller(null);
      setJourneys([]);
      setActivities([]);
      setTasks([]);
      setError(err instanceof Error ? err.message : "Failed to load.");
      setLoading(false);
      return;
    }
    const [journeysRes, activitiesRes, tasksRes] = await Promise.allSettled([
      fetchTravellerJourneys(travellerId),
      fetchTravellerActivities(travellerId),
      fetchTravellerTasks(travellerId),
    ]);
    setJourneys(journeysRes.status === "fulfilled" ? journeysRes.value : []);
    setActivities(activitiesRes.status === "fulfilled" ? activitiesRes.value : []);
    setTasks(tasksRes.status === "fulfilled" ? tasksRes.value : []);
    const subErrors = [journeysRes, activitiesRes, tasksRes].filter(
      (r): r is PromiseRejectedResult => r.status === "rejected",
    );
    if (subErrors.length === [journeysRes, activitiesRes, tasksRes].length) {
      const msg = subErrors[0].reason;
      setError(msg instanceof Error ? msg.message : "Failed to load profile sections.");
    }
    setLoading(false);
  }, [travellerId]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <CrmPage title="" hideHeader>
      {error ? <p className="text-sm text-[var(--crm-danger)]">{error}</p> : null}
      {loading && !traveller ? <CrmProfileHeaderSkeleton /> : null}
      {traveller ? (
        <CrmTravellerProfileView
          traveller={traveller}
          journeys={journeys}
          activities={activities}
          tasks={tasks}
          canQualify={canQualify}
          canPauseAutomations={canPauseAutomations}
          onRefresh={load}
        />
      ) : null}
    </CrmPage>
  );
}