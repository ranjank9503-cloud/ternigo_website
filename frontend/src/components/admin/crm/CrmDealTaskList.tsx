"use client";

import Link from "next/link";
import type { DealRecord } from "@/lib/adminCrmApi";
import { DEAL_STATUS_LABELS, dealStatusBadgeClass } from "@/lib/dealWorkflow";

function formatWhen(iso: string) {
  return new Date(iso).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default function CrmDealTaskList({
  tasks,
  emptyMessage = "No tasks in this view.",
}: {
  tasks: DealRecord[];
  emptyMessage?: string;
}) {
  if (tasks.length === 0) {
    return (
      <p className="crm-card px-4 py-8 text-center text-[var(--crm-ink-muted)]">{emptyMessage}</p>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {tasks.map((task) => {
        const overdue = task.nextFollowUpAt && new Date(task.nextFollowUpAt) < new Date();
        return (
          <Link
            key={task.id}
            href={`/admin/crm/requests/${task.id}`}
            className={`crm-card flex flex-wrap items-center justify-between gap-3 px-4 py-3 transition hover:shadow-md ${
              overdue ? "border-[#f5c4c0]" : ""
            }`}
          >
            <div>
              <p className="font-semibold text-[var(--crm-ink)]">
                DEAL-{String(task.dealNumber).padStart(4, "0")} · {task.contactName}
              </p>
              <p className="text-sm text-[var(--crm-ink-muted)]">{task.destinationLabel}</p>
            </div>
            <div className="text-right">
              <span
                className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${dealStatusBadgeClass(task.status)}`}
              >
                {DEAL_STATUS_LABELS[task.status] ?? task.status}
              </span>
              {task.nextFollowUpAt ? (
                <p
                  className={`mt-1 text-xs font-medium ${overdue ? "text-[var(--crm-danger)]" : "text-[var(--crm-ink-muted)]"}`}
                >
                  {overdue ? "Overdue · " : ""}
                  {formatWhen(task.nextFollowUpAt)}
                </p>
              ) : null}
            </div>
          </Link>
        );
      })}
    </div>
  );
}