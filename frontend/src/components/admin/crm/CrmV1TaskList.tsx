"use client";

import CrmDispositionDrawer from "@/components/admin/crm/CrmDispositionDrawer";
import {
  completeCrmTask,
  fetchTravellerById,
  type CrmTaskRecord,
  type CrmTravellerRecord,
} from "@/lib/adminCrmApi";
import Link from "next/link";
import { useState } from "react";

function formatWhen(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
}

export default function CrmV1TaskList({
  tasks,
  onRefresh,
}: {
  tasks: CrmTaskRecord[];
  onRefresh: () => void;
}) {
  const [activeTask, setActiveTask] = useState<CrmTaskRecord | null>(null);
  const [traveller, setTraveller] = useState<CrmTravellerRecord | null>(null);
  const [error, setError] = useState("");

  async function openComplete(task: CrmTaskRecord) {
    setError("");
    setActiveTask(task);
    if (task.travellerId) {
      try {
        const t = await fetchTravellerById(task.travellerId);
        setTraveller(t);
      } catch {
        setTraveller(null);
      }
    } else {
      setTraveller(null);
    }
  }

  async function completeWithoutDisposition(task: CrmTaskRecord) {
    setError("");
    try {
      await completeCrmTask(task.id, {});
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not complete.");
    }
  }

  if (tasks.length === 0) {
    return (
      <p className="crm-card px-4 py-8 text-center text-[var(--crm-ink-muted)]">No tasks.</p>
    );
  }

  return (
    <>
      {error ? <p className="mb-3 text-sm text-[var(--crm-danger)]">{error}</p> : null}
      <CrmDispositionDrawer
        traveller={traveller}
        open={Boolean(activeTask && traveller)}
        onClose={() => {
          setActiveTask(null);
          setTraveller(null);
        }}
        taskId={activeTask?.id}
        onSaved={() => {
          setActiveTask(null);
          setTraveller(null);
          onRefresh();
        }}
      />

      <div className="flex flex-col gap-2">
        {tasks.map((task) => {
          const overdue = task.dueAt && new Date(task.dueAt) < new Date();
          const needsDisposition =
            task.taskType === "Follow-up" || task.title.startsWith("B7:");
          return (
            <div
              key={task.id}
              className={`crm-card flex flex-wrap items-center justify-between gap-3 px-4 py-3 ${
                overdue ? "border-[#f5c4c0]" : ""
              }`}
            >
              <div>
                <p className="font-semibold text-[var(--crm-ink)]">{task.title}</p>
                <p className="text-sm text-[var(--crm-ink-muted)]">
                  {task.taskType}
                  {task.dueAt ? ` · due ${formatWhen(task.dueAt)}` : ""}
                </p>
                {task.travellerId ? (
                  <Link
                    href={`/admin/crm/leads/${task.travellerId}`}
                    className="text-xs font-semibold text-[var(--crm-accent)]"
                  >
                    View traveller
                  </Link>
                ) : null}
              </div>
              <div className="flex gap-2">
                {needsDisposition && task.travellerId ? (
                  <button
                    type="button"
                    className="crm-btn-primary text-sm"
                    onClick={() => void openComplete(task)}
                  >
                    Complete + log outcome
                  </button>
                ) : (
                  <button
                    type="button"
                    className="crm-btn-quiet text-sm"
                    onClick={() => void completeWithoutDisposition(task)}
                  >
                    Mark done
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}