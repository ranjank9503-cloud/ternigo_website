"use client";

import CrmPage from "@/components/admin/crm/CrmPage";
import { completeOpsTask, fetchOpsTasks, type OpsTask } from "@/lib/adminCrmApi";
import Link from "next/link";
import { useEffect, useState } from "react";

function formatWhen(iso: string) {
  return new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
}

export default function CrmOpsTasksPage() {
  const [tasks, setTasks] = useState<OpsTask[]>([]);
  const [error, setError] = useState("");
  const [overdueOnly, setOverdueOnly] = useState(true);

  useEffect(() => {
    fetchOpsTasks(overdueOnly ? { overdue: true } : {})
      .then(setTasks)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load."));
  }, [overdueOnly]);

  return (
    <CrmPage
      title="Ops tasks"
      description="Booking acceptance, voucher generation, installment collection, flight & extras."
    >
      {error ? <p className="mb-4 text-sm text-red-600">{error}</p> : null}

      <label className="mb-4 flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={overdueOnly}
          onChange={(e) => setOverdueOnly(e.target.checked)}
        />
        Overdue only
      </label>

      <ul className="space-y-2">
        {tasks.length === 0 ? (
          <li className="rounded-xl border border-slate-200 bg-white px-4 py-8 text-center text-slate-500">
            No ops tasks match this filter.
          </li>
        ) : (
          tasks.map((task) => (
            <li key={task.id} className="rounded-xl border border-slate-200 bg-white p-4 text-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-slate-900">{task.title}</p>
                  <p className="text-slate-600">
                    {task.status}
                    {task.dueAt ? ` · due ${formatWhen(task.dueAt)}` : ""}
                  </p>
                  <Link
                    href={`/admin/crm/operations/${task.tripOperationId}`}
                    className="mt-1 inline-block text-sky-600 hover:underline"
                  >
                    Open trip
                  </Link>
                </div>
                {task.status === "open" ? (
                  <button
                    type="button"
                    onClick={async () => {
                      await completeOpsTask(task.id);
                      setTasks((prev) =>
                        prev.map((t) =>
                          t.id === task.id ? { ...t, status: "done" } : t,
                        ),
                      );
                    }}
                    className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-medium text-white"
                  >
                    Mark done
                  </button>
                ) : null}
              </div>
            </li>
          ))
        )}
      </ul>
    </CrmPage>
  );
}
