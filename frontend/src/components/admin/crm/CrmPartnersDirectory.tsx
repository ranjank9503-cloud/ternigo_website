"use client";

import { fetchAdminPropertyProfiles, type PropertyProfile } from "@/lib/adminApi";
import {
  fetchPartnerDirectory,
  fetchPartnerRoster,
  type CrmPartnerRosterEntry,
} from "@/lib/adminCrmApi";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

type PartnerTypeFilter =
  | "all"
  | "hotels"
  | "dmc"
  | "transport"
  | "activities"
  | "flights";

const TYPE_FILTERS: { id: PartnerTypeFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "hotels", label: "Hotels" },
  { id: "dmc", label: "Local experts (DMC)" },
  { id: "transport", label: "Transport" },
  { id: "activities", label: "Activities" },
  { id: "flights", label: "Flights" },
];

function partnerType(p: PropertyProfile): string {
  const c = String(p.category ?? "").trim();
  if (/resort/i.test(c)) return "Resort";
  if (/villa|home/i.test(c)) return "Villa";
  if (/hotel/i.test(c)) return "Hotel";
  return c || "Hotel";
}

function isStayPartner(p: PropertyProfile): boolean {
  const t = partnerType(p);
  return t === "Hotel" || t === "Resort" || t === "Villa";
}

function destinationLabel(p: PropertyProfile) {
  const city = p.cityName || p.place;
  if (city) return city;
  return p.destinationSlug.replace(/-/g, " ");
}

function titleCaseDestination(slug: string) {
  return slug
    .replace(/-/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function CrmPartnersDirectory({
  refreshKey = 0,
  onRequestAdd,
}: {
  refreshKey?: number;
  onRequestAdd?: () => void;
}) {
  const [properties, setProperties] = useState<PropertyProfile[]>([]);
  const [error, setError] = useState("");
  const [typeFilter, setTypeFilter] = useState<PartnerTypeFilter>("all");
  const [q, setQ] = useState("");
  const [ledgerLines, setLedgerLines] = useState<Awaited<ReturnType<typeof fetchPartnerDirectory>>>(
    [],
  );
  const [roster, setRoster] = useState<CrmPartnerRosterEntry[]>([]);

  const load = useCallback(() => {
    Promise.all([
      fetchAdminPropertyProfiles(),
      fetchPartnerDirectory().catch(() => []),
      fetchPartnerRoster().catch(() => []),
    ])
      .then(([props, lines, rosterRows]) => {
        setProperties(props);
        setLedgerLines(lines);
        setRoster(rosterRows);
        setError("");
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load."));
  }, []);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const stayPartners = useMemo(() => properties.filter(isStayPartner), [properties]);

  const ledgerByCategory = useMemo(() => {
    const map: Record<string, number> = {};
    for (const line of ledgerLines) {
      map[line.category] = (map[line.category] ?? 0) + 1;
    }
    return map;
  }, [ledgerLines]);

  const typeCounts = useMemo(() => {
    const rosterByCat = (cat: string) => roster.filter((r) => r.category === cat).length;
    return {
      all: properties.length + roster.length,
      hotels: stayPartners.length + rosterByCat("hotels"),
      dmc: rosterByCat("dmc") + (ledgerByCategory.dmc ?? 0),
      transport: rosterByCat("transport") + (ledgerByCategory.transfers ?? 0),
      activities: rosterByCat("activities") + (ledgerByCategory.activities ?? 0),
      flights: rosterByCat("flights") + (ledgerByCategory.flights ?? 0),
    };
  }, [properties.length, stayPartners.length, roster, ledgerByCategory]);

  const visible = useMemo(() => {
    let list: PropertyProfile[] = [];
    if (typeFilter === "all") list = properties;
    else if (typeFilter === "hotels") list = stayPartners;
    else list = [];

    const needle = q.trim().toLowerCase();
    if (needle) {
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(needle) ||
          p.destinationSlug.toLowerCase().includes(needle) ||
          destinationLabel(p).toLowerCase().includes(needle),
      );
    }
    return list;
  }, [properties, stayPartners, typeFilter, q]);

  const emptyDestination = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle || visible.length > 0) return null;
    const hit = properties.find(
      (p) => p.destinationSlug.toLowerCase().includes(needle) || destinationLabel(p).toLowerCase().includes(needle),
    );
    if (hit) return destinationLabel(hit);
    if (/^[a-z-]+$/.test(needle)) return titleCaseDestination(needle);
    return q.trim();
  }, [q, visible.length, properties]);

  const showAside = typeFilter !== "all" || q.trim() !== "" || visible.length < properties.length;

  return (
    <div className="flex flex-wrap items-start gap-5">
      <div className="flex min-w-0 flex-[3_1_560px] flex-col gap-4">
        <label className="flex max-w-lg items-center gap-2 rounded-full border border-[var(--crm-line-strong)] bg-[var(--crm-surface)] px-3.5 py-2 text-sm">
          <span className="crm-muted shrink-0">Search</span>
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Partner or destination"
            className="min-w-0 flex-1 border-0 bg-transparent text-[15px] outline-none"
          />
        </label>

        <div className="flex flex-wrap gap-2">
          {TYPE_FILTERS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              aria-pressed={typeFilter === id}
              onClick={() => setTypeFilter(id)}
              className={`h-9 rounded-full px-4 text-sm font-semibold ${
                typeFilter === id
                  ? "bg-[var(--crm-ink)] text-white"
                  : "border border-[var(--crm-line-strong)] bg-white text-[var(--crm-ink)]"
              }`}
            >
              {label} · {typeCounts[id]}
            </button>
          ))}
        </div>

        {error ? <p className="text-sm text-[var(--crm-danger)]">{error}</p> : null}

        <section className="crm-card overflow-hidden" aria-label="Partner directory">
          {typeFilter !== "all" && typeFilter !== "hotels" ? (
            <RosterAndLedgerTable typeFilter={typeFilter} lines={ledgerLines} roster={roster} q={q} />
          ) : typeFilter === "hotels" && roster.filter((r) => r.category === "hotels").length > 0 ? (
            <RosterTable rows={roster.filter((r) => r.category === "hotels")} q={q} />
          ) : visible.length === 0 ? (
            <p className="crm-muted px-6 py-10 text-center text-sm">
              No partners match this filter.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[880px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--crm-line)] text-[13px] font-semibold text-[var(--crm-ink-muted)]">
                    <th className="px-5 py-3">Travel partner</th>
                    <th className="px-3 py-3">Type</th>
                    <th className="px-3 py-3">Destination</th>
                    <th className="px-3 py-3">Contact</th>
                    <th className="px-3 py-3">Rating</th>
                    <th className="px-3 py-3">Trips {new Date().getFullYear()}</th>
                    <th className="px-3 py-3">Contract</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((p) => (
                    <tr key={p.slug} className="border-b border-[var(--crm-line)] last:border-0 hover:bg-[#f8fafc]">
                      <td className="px-5 py-3 font-bold">{p.name}</td>
                      <td className="px-3 py-3">{partnerType(p)}</td>
                      <td className="crm-muted px-3 py-3">{destinationLabel(p)}</td>
                      <td className="crm-muted px-3 py-3">Stays desk · Admin</td>
                      <td className="px-3 py-3 tabular-nums">
                        {p.reviews != null ? `★ ${p.reviews}` : "—"}
                      </td>
                      <td className="crm-muted px-3 py-3">—</td>
                      <td className="px-3 py-3">
                        <span className="crm-tag bg-[#f1f4f7] text-[var(--crm-ink-muted)]">Library stay</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {showAside ? (
        <aside
          className="crm-card flex min-w-0 flex-[1_1_280px] flex-col items-center gap-3 p-8 text-center"
          aria-labelledby="crm-partners-aside-title"
        >
          {emptyDestination ? (
            <>
              <span className="grid h-16 w-16 place-items-center rounded-full bg-[var(--crm-soft)] text-[var(--crm-ocean)]">
                <svg className="h-7 w-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                  <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z" />
                  <circle cx="12" cy="10" r="3" />
                </svg>
              </span>
              <span className="text-[13px] font-semibold text-[var(--crm-ink-muted)] uppercase">
                Empty state · filter “{emptyDestination}”
              </span>
              <h2 id="crm-partners-aside-title" className="font-display m-0 text-lg font-bold">
                No travel partners in {emptyDestination} yet
              </h2>
              <p className="crm-muted m-0 text-sm leading-relaxed">
                Add a stay or DMC partner so you can price and confirm journeys for this destination.
              </p>
              <button
                type="button"
                className="crm-btn-primary"
                onClick={() => onRequestAdd?.()}
              >
                Add a {emptyDestination} partner
              </button>
            </>
          ) : (
            <>
              <span className="grid h-16 w-16 place-items-center rounded-full bg-[var(--crm-soft)] text-[var(--crm-ocean)]">
                +
              </span>
              <h2 id="crm-partners-aside-title" className="font-display m-0 text-lg font-bold">
                Partner library
              </h2>
              <p className="crm-muted m-0 text-sm leading-relaxed">
                Stays sync from the property library. DMC, transport, and flights use FM3 when the partner
                module lands.
              </p>
              <Link href="/admin/stays" className="crm-btn-quiet text-sm">
                Manage stays
              </Link>
            </>
          )}
        </aside>
      ) : null}
    </div>
  );
}

function RosterTable({ rows, q }: { rows: CrmPartnerRosterEntry[]; q: string }) {
  const needle = q.trim().toLowerCase();
  const visible = rows.filter((r) => {
    if (!needle) return true;
    return (
      r.name.toLowerCase().includes(needle) ||
      r.destinationLabel.toLowerCase().includes(needle) ||
      r.contactName.toLowerCase().includes(needle)
    );
  });
  if (!visible.length) {
    return <p className="crm-muted px-6 py-10 text-center text-sm">No roster partners match.</p>;
  }
  return (
    <SimplePartnerTable
      head={["Partner", "Destination", "Contact", "Contract"]}
      rows={visible.map((r) => [
        r.name,
        r.destinationLabel || "—",
        r.contactName || r.phone || r.email || "—",
        r.contractStatus,
      ])}
    />
  );
}

function RosterAndLedgerTable({
  typeFilter,
  lines,
  roster,
  q,
}: {
  typeFilter: PartnerTypeFilter;
  lines: Awaited<ReturnType<typeof fetchPartnerDirectory>>;
  roster: CrmPartnerRosterEntry[];
  q: string;
}) {
  const catMap: Record<string, string> = {
    dmc: "dmc",
    transport: "transport",
    flights: "flights",
    activities: "activities",
  };
  const cat = catMap[typeFilter] ?? typeFilter;
  const rosterRows = roster.filter((r) => r.category === cat || (cat === "transport" && r.category === "transport"));
  return (
    <div className="flex flex-col gap-6 p-2">
      {rosterRows.length > 0 ? (
        <div>
          <h3 className="crm-muted m-0 px-4 text-xs font-semibold uppercase">FM3 roster</h3>
          <RosterTable rows={rosterRows} q={q} />
        </div>
      ) : null}
      <LegacyLedgerTable typeFilter={typeFilter} lines={lines} q={q} />
    </div>
  );
}

function SimplePartnerTable({ head, rows }: { head: string[]; rows: string[][] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] text-left text-sm">
        <thead>
          <tr className="crm-muted border-b border-[var(--crm-line)]">
            {head.map((h) => (
              <th key={h} className="px-5 py-3 font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((cells, i) => (
            <tr key={i} className="border-b border-[var(--crm-line)] last:border-0">
              {cells.map((cell, j) => (
                <td key={j} className={`px-5 py-3 ${j === 0 ? "font-semibold" : "crm-muted"}`}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function LegacyLedgerTable({
  typeFilter,
  lines,
  q,
}: {
  typeFilter: PartnerTypeFilter;
  lines: Awaited<ReturnType<typeof fetchPartnerDirectory>>;
  q: string;
}) {
  const cat =
    typeFilter === "dmc"
      ? "dmc"
      : typeFilter === "flights"
        ? "flights"
        : "transfers";
  const needle = q.trim().toLowerCase();
  const rows = lines.filter((l) => {
    if (typeFilter === "transport") {
      if (l.category !== "transfers" && l.category !== "transport") return false;
    } else if (l.category !== cat) return false;
    if (!needle) return true;
    return (
      l.partnerName.toLowerCase().includes(needle) ||
      (l.journeyNumber ?? "").toLowerCase().includes(needle) ||
      (l.travellerName ?? "").toLowerCase().includes(needle)
    );
  });

  if (rows.length === 0) {
    return (
      <p className="crm-muted px-6 py-10 text-center text-sm">
        No FM3 journey partner lines yet — confirm partners on a journey L4 tab.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] text-left text-sm">
        <thead>
          <tr className="crm-muted border-b border-[var(--crm-line)]">
            <th className="px-5 py-3 font-semibold">Partner</th>
            <th className="px-3 py-3 font-semibold">Journey</th>
            <th className="px-3 py-3 font-semibold">Traveller</th>
            <th className="px-3 py-3 font-semibold">Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((l) => (
            <tr key={l.id} className="border-b border-[var(--crm-line)] last:border-0">
              <td className="px-5 py-3 font-semibold">{l.partnerName}</td>
              <td className="px-3 py-3">
                {l.journeyNumber ? (
                  <Link
                    href={`/admin/crm/journeys/${l.journeyId}`}
                    className="font-semibold text-[var(--crm-accent)]"
                  >
                    {l.journeyNumber}
                  </Link>
                ) : (
                  "—"
                )}
              </td>
              <td className="crm-muted px-3 py-3">{l.travellerName || "—"}</td>
              <td className="px-3 py-3">{l.status}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}