"use client";

import {
  bookingFilterLabel,
  bookingFilterTabClass,
  bookingPaidLabel,
  bookingRowUrgent,
  bookingStatusChip,
  daysUntilDeparture,
  formatBookingTravelDate,
  tripOpMatchesBookingFilter,
  type BookingViewFilter,
} from "@/lib/crm/bookingsLabels";
import {
  fetchJourneyByDealId,
  fetchPartnerDirectory,
  fetchTripOperations,
  type CrmJourneyRecord,
  type JourneyPartnerLine,
  type TripOperationRecord,
} from "@/lib/adminCrmApi";

type PartnerLineRow = JourneyPartnerLine & {
  journeyNumber?: string;
  travellerName?: string;
};
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

const FILTERS: BookingViewFilter[] = [
  "all",
  "deposit",
  "preparing",
  "ready",
  "travelling",
  "close",
  "closed",
];

function rowMatchesSearch(
  row: TripOperationRecord,
  journey: CrmJourneyRecord | undefined,
  needle: string,
): boolean {
  if (!needle) return true;
  const hay = [
    row.contactName,
    row.destinationLabel,
    row.dealId,
    journey?.journeyNumber,
    `TRIP-${String(row.opNumber).padStart(4, "0")}`,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return hay.includes(needle);
}

function partnersCell(
  journeyId: string | undefined,
  byJourney: Record<string, PartnerLineRow[]>,
): { text: string; className: string } {
  if (!journeyId) return { text: "—", className: "crm-muted" };
  const lines = byJourney[journeyId] ?? [];
  if (!lines.length) return { text: "—", className: "crm-muted" };
  const done = lines.filter(
    (l) => l.status === "confirmed" || l.status === "voucher_ready",
  ).length;
  if (done === lines.length) {
    return { text: "✓", className: "font-semibold text-[var(--crm-success)]" };
  }
  return {
    text: `${done}/${lines.length}`,
    className: "font-semibold text-[var(--crm-warning)]",
  };
}

function docsCell(row: TripOperationRecord): { text: string; className: string } {
  if (row.voucherGeneratedAt) return { text: "✓", className: "font-semibold text-[var(--crm-success)]" };
  if (row.status === "C3_DOCUMENTS" || row.status === "C2_SUPPLIERS") {
    return { text: "—", className: "font-semibold text-[var(--crm-warning)]" };
  }
  return { text: "—", className: "crm-muted" };
}

export default function CrmBookingsList() {
  const [ops, setOps] = useState<TripOperationRecord[]>([]);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<BookingViewFilter>("all");
  const [q, setQ] = useState("");
  const [journeysByDeal, setJourneysByDeal] = useState<Record<string, CrmJourneyRecord>>({});
  const [partnerLinesByJourney, setPartnerLinesByJourney] = useState<
    Record<string, PartnerLineRow[]>
  >({});

  const load = useCallback(() => {
    Promise.all([fetchTripOperations(), fetchPartnerDirectory().catch(() => [])])
      .then(async ([rows, partnerLines]) => {
        setOps(rows);
        const byJourney: Record<string, PartnerLineRow[]> = {};
        for (const line of partnerLines) {
          if (!line.journeyId) continue;
          if (!byJourney[line.journeyId]) byJourney[line.journeyId] = [];
          byJourney[line.journeyId].push(line);
        }
        setPartnerLinesByJourney(byJourney);
        const dealIds = [...new Set(rows.map((r) => r.dealId).filter(Boolean))];
        const pairs = await Promise.all(
          dealIds.map(async (dealId) => {
            const j = await fetchJourneyByDealId(dealId).catch(() => null);
            return j ? ([dealId, j] as const) : null;
          }),
        );
        const map: Record<string, CrmJourneyRecord> = {};
        for (const p of pairs) {
          if (p) map[p[0]] = p[1];
        }
        setJourneysByDeal(map);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load."));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const needle = q.trim().toLowerCase();

  const counts = useMemo(() => {
    const c: Partial<Record<BookingViewFilter, number>> = {};
    for (const f of FILTERS) {
      c[f] = ops.filter((o) => tripOpMatchesBookingFilter(o.status, f)).length;
    }
    return c;
  }, [ops]);

  const visible = useMemo(() => {
    return ops
      .filter((o) => tripOpMatchesBookingFilter(o.status, filter))
      .filter((o) => rowMatchesSearch(o, journeysByDeal[o.dealId], needle))
      .slice()
      .sort((a, b) => {
        const ua = bookingRowUrgent(a.status, a.departureDate) ? 0 : 1;
        const ub = bookingRowUrgent(b.status, b.departureDate) ? 0 : 1;
        if (ua !== ub) return ua - ub;
        return (
          new Date(a.departureDate ?? 0).getTime() - new Date(b.departureDate ?? 0).getTime()
        );
      });
  }, [ops, filter, needle, journeysByDeal]);

  const dateLine = new Date().toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  return (
    <div className="flex flex-col gap-4">
      <label className="flex max-w-lg items-center gap-2 rounded-full border border-[var(--crm-line-strong)] bg-[var(--crm-surface)] px-3.5 py-2 text-sm">
        <span className="crm-muted shrink-0">Search</span>
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Traveller, phone, journey or trip ID"
          className="min-w-0 flex-1 border-0 bg-transparent text-[15px] outline-none"
        />
      </label>

      <p className="crm-muted m-0 text-sm">
        Every journey from acceptance to closure · {dateLine} · sorted by what needs you first
      </p>

      <div className="flex flex-wrap gap-2.5" role="tablist" aria-label="Journey status">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            role="tab"
            aria-selected={filter === f}
            onClick={() => setFilter(f)}
            className={`crm-chip h-9 min-h-0 cursor-pointer border-0 px-3.5 ${bookingFilterTabClass(f, filter === f)}`}
          >
            {bookingFilterLabel(f)} · {counts[f] ?? 0}
          </button>
        ))}
      </div>

      {error ? <p className="text-sm text-[var(--crm-danger)]">{error}</p> : null}

      <section className="crm-card overflow-hidden" aria-label="Journeys">
        {visible.length === 0 ? (
          <p className="crm-muted px-6 py-10 text-center text-sm">
            No journeys in this bucket. Close a deal as won to create trip operations.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1000px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--crm-line)] text-[13px] font-semibold text-[var(--crm-ink-muted)]">
                  <th className="px-5 py-3">Traveller · Journey</th>
                  <th className="px-3 py-3">Travel</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3">Paid</th>
                  <th className="px-3 py-3">Docs</th>
                  <th className="px-3 py-3">Partners</th>
                  <th className="px-3 py-3">Next step</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((row) => {
                  const chip = bookingStatusChip(row.status);
                  const tDays = daysUntilDeparture(row.departureDate);
                  const urgent = bookingRowUrgent(row.status, row.departureDate);
                  const journey = journeysByDeal[row.dealId];
                  const hubHref = journey
                    ? `/admin/crm/journeys/${journey.id}`
                    : `/admin/crm/operations/${row.id}`;
                  const paid = bookingPaidLabel(row);
                  const docs = docsCell(row);
                  const partners = partnersCell(journey?.id, partnerLinesByJourney);

                  return (
                    <tr
                      key={row.id}
                      className={`border-b border-[var(--crm-line)] last:border-0 ${
                        urgent ? "bg-[#fdecea]" : "hover:bg-[#f8fafc]"
                      }`}
                    >
                      <td className="px-5 py-3">
                        <Link
                          href={hubHref}
                          className="font-bold text-[var(--crm-ink)] hover:text-[var(--crm-accent)]"
                        >
                          {row.contactName}
                        </Link>
                        <div className="crm-muted text-[13px]">
                          {row.destinationLabel}
                          {journey ? ` · ${journey.journeyNumber}` : ` · TRIP-${String(row.opNumber).padStart(4, "0")}`}
                        </div>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap tabular-nums">
                        {formatBookingTravelDate(row.departureDate)}
                        {tDays != null && tDays >= 0 && row.status !== "C5_ON_TRIP" ? (
                          <span className="crm-muted block text-xs">T-{tDays}</span>
                        ) : null}
                      </td>
                      <td className="px-3 py-3">
                        <span className={`crm-chip h-[26px] min-h-0 ${chip.className}`}>
                          {chip.label}
                        </span>
                      </td>
                      <td className={`px-3 py-3 tabular-nums ${paid.className}`}>{paid.text}</td>
                      <td className={`px-3 py-3 ${docs.className}`}>{docs.text}</td>
                      <td className={`px-3 py-3 ${partners.className}`}>{partners.text}</td>
                      <td className="max-w-[220px] px-3 py-3 text-[13px] whitespace-normal">
                        {row.handoverNotes ? (
                          <span className="line-clamp-2">{row.handoverNotes}</span>
                        ) : urgent ? (
                          <span className="font-bold text-[var(--crm-danger)]">
                            Gate or handover today · open hub
                          </span>
                        ) : (
                          <Link
                            href={hubHref}
                            className="font-semibold text-[var(--crm-accent)]"
                          >
                            Open journey hub
                          </Link>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <p className="crm-muted m-0 text-[13px]">
        Red rows break an SLA or a gate today. Each row opens its journey hub, where the ready-to-travel
        checklist shows what is still missing.
      </p>
    </div>
  );
}