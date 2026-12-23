"use client";

import { fetchOverdueTaskCount } from "@/lib/adminCrmApi";
import Link from "next/link";
import { useEffect, useState } from "react";

export default function CrmOverdueGuard() {
  const [count, setCount] = useState(0);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    fetchOverdueTaskCount()
      .then(setCount)
      .catch(() => setCount(0));
  }, []);

  if (count === 0 || dismissed) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="max-w-md rounded-xl bg-white p-6 shadow-xl">
        <h3 className="text-lg font-bold text-slate-900">Overdue follow-ups</h3>
        <p className="mt-2 text-sm text-slate-600">
          You have <strong>{count}</strong> deal{count === 1 ? "" : "s"} past{" "}
          <code className="text-xs">next_followup_at</code>. Reschedule or complete them before
          leaving CRM.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Link
            href="/admin/crm/tasks?overdue=1"
            className="rounded-lg bg-ocean px-4 py-2 text-sm font-semibold text-white hover:bg-ocean/90"
            onClick={() => setDismissed(true)}
          >
            View overdue tasks
          </Link>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-600 hover:bg-slate-50"
          >
            Continue anyway
          </button>
        </div>
      </div>
    </div>
  );
}
