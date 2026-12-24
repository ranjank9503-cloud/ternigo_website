"use client";

import {
  fetchDealDetail,
  fetchJourneyById,
  type CrmJourneyRecord,
  type DealDetail,
} from "@/lib/adminCrmApi";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

const LIFECYCLE_STAGES = [
  { id: "enquiry", label: "Enquiry", hint: "Lead captured" },
  { id: "qualify", label: "Qualify", hint: "LQE / six fields" },
  { id: "quote", label: "Quote", hint: "Options + send" },
  { id: "book", label: "Book", hint: "Token & ops handoff" },
  { id: "prep", label: "Prep", hint: "Docs & partners" },
  { id: "travel", label: "Travel", hint: "On-trip support" },
  { id: "post", label: "Post-trip", hint: "NPS & rebook" },
] as const;

function activeIndex(journey: CrmJourneyRecord, detail: DealDetail | null) {
  const status = detail?.deal?.status ?? journey.journeyStatus ?? "";
  if (journey.journeyStatus === "completed" || status === "CLOSED_WON") return 6;
  if (journey.departureDate) {
    const dep = new Date(journey.departureDate);
    const now = new Date();
    if (dep <= now) return 5;
  }
  if (detail?.tripOperation?.id) return 4;
  if (["PAYMENT_PENDING", "CLOSED_WON"].includes(status)) return 3;
  if (["PROPOSAL_SENT", "REVISION_REQUESTED", "QUOTE_IN_PROGRESS"].includes(status)) return 2;
  if (journey.journeyStatus === "planning" || journey.journeyStatus === "qualified") return 1;
  return 0;
}

export default function CrmLifecycleMapPanel({ journeyId }: { journeyId: string }) {
  const [journey, setJourney] = useState<CrmJourneyRecord | null>(null);
  const [detail, setDetail] = useState<DealDetail | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetchJourneyById(journeyId)
      .then(async (j) => {
        setJourney(j);
        if (j.legacyDealId) {
          setDetail(await fetchDealDetail(j.legacyDealId).catch(() => null));
        } else {
          setDetail(null);
        }
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load."))
      .finally(() => setLoading(false));
  }, [journeyId]);

  const active = useMemo(
    () => (journey ? activeIndex(journey, detail) : 0),
    [journey, detail],
  );

  if (loading) return <p className="crm-muted text-sm">Loading lifecycle map…</p>;
  if (error) return <p className="text-sm text-[var(--crm-danger)]">{error}</p>;
  if (!journey) return null;

  return (
    <div className="flex flex-col gap-5">
      <header>
        <Link
          href={`/admin/crm/journeys/${journeyId}`}
          className="text-sm font-semibold text-[var(--crm-accent)]"
        >
          ← Journey hub
        </Link>
        <h1 className="font-display m-0 mt-2 text-2xl font-bold">
          L0 · Lifecycle · {journey.journeyNumber}
        </h1>
        <p className="crm-muted m-0 mt-1 text-sm">
          Enquiry → trip → next trip — where this journey sits today.
        </p>
      </header>

      <section className="crm-card p-6">
        <ol className="m-0 flex list-none flex-col gap-0 p-0">
          {LIFECYCLE_STAGES.map((stage, i) => {
            const state = i < active ? "done" : i === active ? "current" : "upcoming";
            return (
              <li
                key={stage.id}
                className="relative flex gap-4 border-l-2 border-[var(--crm-line)] py-4 pl-6 last:border-transparent"
              >
                <span
                  className={`absolute -left-[9px] top-5 h-4 w-4 rounded-full border-2 ${
                    state === "done"
                      ? "border-[var(--crm-success)] bg-[var(--crm-success)]"
                      : state === "current"
                        ? "border-[var(--crm-ink)] bg-[var(--crm-ink)]"
                        : "border-[var(--crm-line-strong)] bg-white"
                  }`}
                  aria-hidden
                />
                <div>
                  <b className="text-base">{stage.label}</b>
                  <p className="crm-muted m-0 text-sm">{stage.hint}</p>
                  {state === "current" ? (
                    <span className="crm-chip mt-2 inline-flex h-6 min-h-0 bg-[var(--crm-ink)] text-white">
                      Current stage
                    </span>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      <div className="flex flex-wrap gap-3">
        <Link href={`/admin/crm/leads/${journey.travellerId}`} className="crm-btn-quiet text-sm no-underline">
          Traveller profile
        </Link>
        {journey.legacyDealId ? (
          <Link
            href={`/admin/crm/quotes/${journey.legacyDealId}/flow`}
            className="crm-btn-quiet text-sm no-underline"
          >
            Quote flow (Q0)
          </Link>
        ) : null}
        <Link
          href={`/admin/crm/journeys/${journeyId}/post-trip`}
          className="crm-btn-quiet text-sm no-underline"
        >
          Post-trip
        </Link>
      </div>
    </div>
  );
}