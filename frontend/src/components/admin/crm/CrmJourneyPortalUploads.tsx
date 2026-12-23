"use client";

import {
  fetchCrmPortalUploads,
  resolveCrmPortalUpload,
  type CrmPortalUpload,
} from "@/lib/adminCrmApi";
import { useCallback, useEffect, useState } from "react";

export default function CrmJourneyPortalUploads({ dealId }: { dealId: string }) {
  const [uploads, setUploads] = useState<CrmPortalUpload[]>([]);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    const rows = await fetchCrmPortalUploads(dealId);
    setUploads(rows);
  }, [dealId]);

  useEffect(() => {
    reload()
      .catch(() => setUploads([]))
      .finally(() => setLoading(false));
  }, [reload]);

  async function review(uploadId: string, status: "accepted" | "rejected") {
    await resolveCrmPortalUpload(dealId, uploadId, { status });
    await reload();
  }

  if (loading) return null;
  if (!uploads.length) return null;

  const pending = uploads.filter((u) => u.status === "submitted");

  return (
    <section className="crm-card px-5 py-4" aria-labelledby="portal-uploads-title">
      <h3 id="portal-uploads-title" className="m-0 font-display text-base font-bold">
        Portal uploads (L5)
      </h3>
      <p className="crm-muted m-0 mt-1 text-sm">
        {pending.length ? `${pending.length} awaiting review` : "All portal uploads reviewed"}
      </p>
      <ul className="mt-3 space-y-2 text-sm">
        {uploads.slice(0, 8).map((u) => (
          <li
            key={u.id}
            className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--crm-line)] py-2 first:border-t-0"
          >
            <div>
              <span className="font-semibold capitalize">{u.documentType}</span>
              <span className="crm-muted"> · {u.originalFilename}</span>
              {u.ocrHint ? (
                <span className="crm-muted block text-xs">OCR · {u.ocrHint}</span>
              ) : u.ocrStatus && u.ocrStatus !== "skipped" ? (
                <span className="crm-muted block text-xs">OCR · {u.ocrStatus}</span>
              ) : null}
              <span className="crm-muted block text-xs">
                {new Date(u.createdAt).toLocaleString("en-IN")} · {u.status}
              </span>
            </div>
            {u.status === "submitted" ? (
              <div className="flex gap-2">
                <button
                  type="button"
                  className="crm-btn-secondary text-xs"
                  onClick={() => void review(u.id, "accepted")}
                >
                  Verify
                </button>
                <button
                  type="button"
                  className="crm-btn-secondary text-xs"
                  onClick={() => void review(u.id, "rejected")}
                >
                  Re-request
                </button>
              </div>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}