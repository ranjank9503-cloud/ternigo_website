"use client";

import { fetchCrmIntegrationsStatus, type CrmIntegrationsStatus } from "@/lib/adminCrmApi";
import Link from "next/link";
import { useEffect, useState } from "react";

export default function CrmIntegrationsSettingsPanel() {
  const [status, setStatus] = useState<CrmIntegrationsStatus | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchCrmIntegrationsStatus()
      .then(setStatus)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load."));
  }, []);

  if (error) return <p className="text-sm text-[var(--crm-danger)]">{error}</p>;
  if (!status) return <p className="crm-muted text-sm">Loading channel status…</p>;

  const channels = Object.values(status.channels ?? {});

  return (
    <div className="flex flex-col gap-5">
      <p className="crm-muted m-0 text-sm">
        AU10 · Live status from environment and template flags. Cron secret:{" "}
        {status.cron.secretConfigured ? "configured" : "missing on API project"}.
      </p>
      <section className="crm-card divide-y divide-[var(--crm-line)] overflow-hidden">
        {channels.length === 0 ? (
          <p className="crm-muted px-5 py-6 text-sm">No channel rows returned.</p>
        ) : (
          channels.map((ch) => (
            <div key={ch.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
              <div>
                <b className="text-sm">{ch.label ?? ch.id}</b>
                <p className="crm-muted m-0 mt-1 text-xs">
                  {ch.mode}
                  {ch.envKeys?.length ? ` · ${ch.envKeys.join(", ")}` : ""}
                  {"detail" in ch && ch.detail ? ` · ${ch.detail}` : ""}
                  {"usedBy" in ch && ch.usedBy?.length ? ` · Used by ${ch.usedBy.join(", ")}` : ""}
                </p>
              </div>
              <span
                className={`inline-flex h-[26px] items-center rounded-full px-2.5 text-xs font-semibold ${
                  ch.configured
                    ? "bg-[#e3f4f2] text-[var(--crm-success)]"
                    : "bg-[#fdecea] text-[var(--crm-danger)]"
                }`}
              >
                {ch.configured ? "Connected" : "Needs setup"}
              </span>
            </div>
          ))
        )}
      </section>
      <Link
        href="/admin/crm/settings/automations"
        className="text-sm font-semibold text-[var(--crm-accent)]"
      >
        ← Automations catalogue (AU1)
      </Link>
    </div>
  );
}