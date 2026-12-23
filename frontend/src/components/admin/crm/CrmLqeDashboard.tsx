"use client";

import { CrmLoadingState, CrmStatCardsSkeleton } from "@/components/admin/crm/fm0/CrmLoading";
import CrmTravellerQueueList from "@/components/admin/crm/CrmTravellerQueueList";
import { fetchCrmReportsDashboard, type CrmReportsDashboard } from "@/lib/adminCrmApi";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

export default function CrmLqeDashboard() {
  const [data, setData] = useState<CrmReportsDashboard | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    fetchCrmReportsDashboard({ variant: "lqe" })
      .then((d) => {
        setData(d);
        setError("");
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load."));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const lqe = data?.lqe;

  return (
    <div className="flex flex-col gap-5">
      {error ? <p className="text-sm text-[var(--crm-danger)]">{error}</p> : null}
      {data ? (
        <p className="crm-muted m-0 text-xs">
          R3 · Live at {new Date(data.computedAt).toLocaleString("en-IN")} · refreshes on load
        </p>
      ) : null}

      {!data && !error ? (
        <>
          <CrmStatCardsSkeleton count={3} />
          <CrmLoadingState message="Loading qualification dashboard…" className="py-8" />
        </>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Kpi label="To qualify" value={lqe?.counts.toQualify ?? 0} />
            <Kpi label="Ready to hand off" value={lqe?.counts.readyHandoff ?? 0} tone="ok" />
            <Kpi label="Pending accept" value={lqe?.counts.pendingHandoff ?? 0} tone="warn" />
          </div>

          <section className="crm-card p-5">
            <SectionHeader title="Qualification queue" href="/admin/crm/my-day" />
            <CrmTravellerQueueList
              travellers={lqe?.toQualify ?? []}
              emptyMessage="Queue is clear."
              highlightOverdue={false}
              showQualification
            />
          </section>

          {(lqe?.readyHandoff?.length ?? 0) > 0 ? (
            <section className="crm-card p-5">
              <h2 className="font-display m-0 text-lg font-bold">Ready for handoff</h2>
              <CrmTravellerQueueList
                travellers={lqe?.readyHandoff ?? []}
                emptyMessage=""
                highlightOverdue={false}
                showQualification
              />
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}

function Kpi({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: number;
  tone?: "default" | "ok" | "warn";
}) {
  const border =
    tone === "ok"
      ? "border-[var(--crm-success)]"
      : tone === "warn"
        ? "border-[var(--crm-warning)]"
        : "";
  return (
    <div className={`crm-card p-4 ${border}`}>
      <span className="crm-muted text-sm font-semibold">{label}</span>
      <p className="font-display m-0 mt-1 text-3xl font-bold tabular-nums">{value}</p>
    </div>
  );
}

function SectionHeader({ title, href }: { title: string; href: string }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-2">
      <h2 className="font-display m-0 text-lg font-bold">{title}</h2>
      <Link href={href} className="text-sm font-semibold text-[var(--crm-accent)]">
        My Day →
      </Link>
    </div>
  );
}