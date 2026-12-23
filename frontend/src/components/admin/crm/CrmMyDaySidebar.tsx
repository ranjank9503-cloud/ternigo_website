"use client";

import {
  completeCrmTask,
  type CrmMyDayPayload,
  type CrmTaskRecord,
  type CrmTravellerRecord,
} from "@/lib/adminCrmApi";
import { travellerInitials } from "@/lib/crm/leadsListUtils";
import { bookingsNeedYouTagClass } from "@/lib/crm/myDayLabels";
import Link from "next/link";
import { useState } from "react";

export function CrmMyDayNoNextStepNotice({
  travellers,
}: {
  travellers: CrmTravellerRecord[];
}) {
  if (travellers.length === 0) return null;
  return (
    <div className="crm-notice crm-notice--warning" role="status">
      <svg
        className="h-[22px] w-[22px] shrink-0"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        aria-hidden
      >
        <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01" />
      </svg>
      <div>
        <p className="crm-notice-title">
          {travellers.length} lead{travellers.length === 1 ? "" : "s"} have no next step
        </p>
        <p className="m-0">
          Set a follow-up so nobody waits on us.{" "}
          <Link href="/admin/crm/leads" className="font-semibold text-[var(--crm-ocean)]">
            Review in leads list
          </Link>
        </p>
      </div>
    </div>
  );
}

export function CrmMyDayTasksCard({
  tasks,
  doneToday,
  target,
  onChanged,
}: {
  tasks: CrmTaskRecord[];
  doneToday: number;
  target?: number;
  onChanged: () => void;
}) {
  const [busyId, setBusyId] = useState<string | null>(null);

  async function toggleDone(task: CrmTaskRecord, checked: boolean) {
    if (!checked || task.status === "done") return;
    setBusyId(task.id);
    try {
      await completeCrmTask(task.id, {});
      onChanged();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="crm-card flex flex-col gap-3 px-6 py-5" aria-labelledby="my-day-tasks">
      <div className="flex items-center justify-between gap-2">
        <h2 id="my-day-tasks" className="font-display m-0 text-xl font-bold text-[var(--crm-ink)]">
          Tasks due today
        </h2>
        <Link href="/admin/crm/tasks" className="text-sm font-semibold text-[var(--crm-accent)]">
          All tasks
        </Link>
      </div>
      {target != null ? (
        <p className="crm-muted m-0 text-sm">
          {doneToday} of {target} completed today
        </p>
      ) : null}
      {tasks.length === 0 ? (
        <p className="crm-muted m-0 text-sm">No tasks due today.</p>
      ) : (
        tasks.map((task) => {
          const done = task.status === "done";
          return (
            <label
              key={task.id}
              className="flex cursor-pointer items-start gap-3 text-[15px] leading-[22px]"
            >
              <input
                type="checkbox"
                className="mt-1 h-5 w-5 accent-[var(--crm-ocean)]"
                checked={done}
                disabled={busyId === task.id || done}
                onChange={(e) => toggleDone(task, e.target.checked)}
              />
              <span className={`flex-1 ${done ? "text-[var(--crm-ink-muted)] line-through" : ""}`}>
                {task.title}
                {task.dueAt ? (
                  <>
                    <br />
                    <span className="crm-muted text-sm">
                      {task.travellerName ?? "—"} ·{" "}
                      {new Date(task.dueAt).toLocaleTimeString("en-IN", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </>
                ) : null}
              </span>
              <span
                className={`crm-tag ${
                  String(task.priority).toLowerCase() === "high"
                    ? "crm-tag--danger"
                    : "bg-[var(--crm-soft)] text-[var(--crm-ink)]"
                }`}
              >
                {String(task.priority).toLowerCase() === "high" ? "High" : "Normal"}
              </span>
            </label>
          );
        })
      )}
    </section>
  );
}

export function CrmMyDayBookingsCard({ items }: { items: CrmMyDayPayload["bookingsNeedYou"] }) {
  return (
    <section className="crm-card flex flex-col gap-3.5 px-6 py-5" aria-labelledby="my-day-bookings">
      <div className="flex items-center justify-between gap-2">
        <h2 id="my-day-bookings" className="font-display m-0 text-xl font-bold text-[var(--crm-ink)]">
          Bookings that need you
        </h2>
        <Link href="/admin/crm/bookings" className="text-sm font-semibold text-[var(--crm-accent)]">
          All bookings
        </Link>
      </div>
      {items.length === 0 ? (
        <p className="crm-muted m-0 text-sm">Nothing urgent in fulfillment.</p>
      ) : (
        items.map((b) => {
          const styles = bookingsNeedYouTagClass(b.reason);
          const href = `/admin/ops/trips/${b.tripOperationId}`;
          const dep = b.departureDate
            ? `departs ${new Date(b.departureDate).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`
            : null;
          return (
            <div key={b.tripOperationId} className="flex items-center gap-3">
              <span className={`crm-avatar ${styles.avatar}`}>{travellerInitials(b.contactName)}</span>
              <div className="min-w-0 flex-1 text-[15px] leading-[22px]">
                <Link
                  href={href}
                  className="font-semibold text-[var(--crm-ink)] no-underline hover:text-[var(--crm-accent)]"
                >
                  {b.contactName}
                </Link>
                <div className="crm-muted text-sm">
                  {b.destinationLabel}
                  {dep ? ` · ${dep}` : ""}
                </div>
              </div>
              <span className={`crm-tag shrink-0 ${styles.tag}`}>{b.reason}</span>
            </div>
          );
        })
      )}
    </section>
  );
}