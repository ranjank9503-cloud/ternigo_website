"use client";

import { fetchJourneyActivityFeed, type JourneyHubFeedItem } from "@/lib/adminCrmApi";
import Link from "next/link";
import { useEffect, useState } from "react";

function FeedKindChip({ kind }: { kind: string }) {
  const label =
    kind === "deal_event" ? "Deal" : kind === "task" ? "Task" : kind === "activity" ? "Touchpoint" : kind;
  const cls =
    kind === "task"
      ? "bg-[#fff4e0] text-[var(--crm-warning)]"
      : kind === "deal_event"
        ? "bg-[var(--crm-soft)] text-[var(--crm-ocean)]"
        : "bg-[#e3f4f2] text-[var(--crm-success)]";
  return <span className={`crm-chip h-5 min-h-0 px-2 text-[11px] ${cls}`}>{label}</span>;
}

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

export default function CrmJourneyActivityTab({
  journeyId,
  travellerId,
}: {
  journeyId: string;
  travellerId: string;
}) {
  const [items, setItems] = useState<JourneyHubFeedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchJourneyActivityFeed(journeyId)
      .then((rows) => {
        if (!cancelled) setItems(rows);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load activity.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [journeyId]);

  if (loading) return <p className="crm-muted text-sm">Loading activity…</p>;
  if (error) return <p className="text-sm text-[var(--crm-danger)]">{error}</p>;

  return (
    <section className="crm-card p-6" aria-labelledby="journey-activity">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="journey-activity" className="font-display m-0 text-xl font-bold">
          Activity
        </h2>
        <Link
          href={`/admin/crm/leads/${travellerId}`}
          className="text-sm font-semibold text-[var(--crm-accent)]"
        >
          Full traveller timeline →
        </Link>
      </div>
      <p className="crm-muted mt-1 text-[13px]">
        CRM activities and deal events for this journey&apos;s linked deal.
      </p>
      {items.length === 0 ? (
        <p className="crm-muted mt-4 text-sm">No activity recorded yet.</p>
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
              <span className="crm-muted mt-1 inline-flex flex-wrap items-center gap-1 text-xs">
                <FeedKindChip kind={row.kind} />
                {row.meta?.automated ? <span>automated</span> : null}
                {row.meta?.channel ? <span>{String(row.meta.channel)}</span> : null}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}