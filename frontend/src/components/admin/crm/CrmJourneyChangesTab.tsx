"use client";

import { CrmLoadingState } from "@/components/admin/crm/fm0/CrmLoading";
import { fetchJourneyChangesFeed, type JourneyHubFeedItem } from "@/lib/adminCrmApi";
import Link from "next/link";
import { useEffect, useState } from "react";

function formatWhen(iso: string) {
  try {
    return new Intl.DateTimeFormat("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export default function CrmJourneyChangesTab({
  journeyId,
  dealId,
}: {
  journeyId: string;
  dealId: string | null;
}) {
  const [items, setItems] = useState<JourneyHubFeedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchJourneyChangesFeed(journeyId)
      .then((rows) => {
        if (!cancelled) setItems(rows);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load changes.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [journeyId]);

  if (loading) {
    return <CrmLoadingState message="Loading changes…" className="py-8" />;
  }
  if (error) return <p className="text-sm text-[var(--crm-danger)]">{error}</p>;

  return (
    <section className="crm-card p-6" aria-labelledby="journey-changes">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="journey-changes" className="font-display m-0 text-xl font-bold">
          Changes
        </h2>
        <div className="flex flex-wrap gap-3">
          <Link
            href={`/admin/crm/journeys/${journeyId}/changes`}
            className="text-sm font-semibold text-[var(--crm-accent)]"
          >
            L8 full workspace →
          </Link>
          {dealId ? (
            <Link
              href={`/admin/crm/quotes/${dealId}/revise`}
              className="text-sm font-semibold text-[var(--crm-accent)]"
            >
              Quote revision →
            </Link>
          ) : null}
        </div>
      </div>
      <p className="crm-muted mt-1 text-[13px]">
        Quote change requests, pipeline moves, and post-booking amendments for this journey.
      </p>
      {items.length === 0 ? (
        <p className="crm-muted mt-4 text-sm">
          No change events yet. Traveller Q3 change requests and deal status moves appear here.
        </p>
      ) : (
        <ul className="m-0 mt-4 list-none divide-y divide-[var(--crm-line)] p-0">
          {items.map((row) => (
            <li key={row.id} className="py-3 text-sm">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="m-0 font-semibold text-[var(--crm-ink)]">{row.title}</h3>
                <span className="crm-muted text-xs tabular-nums">{formatWhen(row.at)}</span>
              </div>
              {row.body ? (
                <p className="crm-muted m-0 mt-1 text-[13px] leading-relaxed">{row.body}</p>
              ) : null}
              <span className="crm-muted mt-1 inline-block text-xs capitalize">
                {row.kind.replace(/_/g, " ")}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}