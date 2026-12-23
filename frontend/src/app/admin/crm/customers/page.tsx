"use client";

import CrmPage from "@/components/admin/crm/CrmPage";
import { searchCrmCustomers, type CrmCustomerSearchHit } from "@/lib/adminCrmApi";
import {
  attributionDetailRows,
  leadChannelLabel,
  resolveLeadAttribution,
} from "@/lib/leadAttribution";
import { DEAL_STATUS_LABELS, dealStatusBadgeClass } from "@/lib/dealWorkflow";
import { formatInr } from "@/lib/pricing";
import Link from "next/link";
import { useCallback, useState } from "react";

function formatWhen(iso: string) {
  return new Date(iso).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

const TEST_LINKS = [
  {
    label: "Homepage + Instagram UTM",
    href: "/?utm_source=instagram&utm_medium=paid&utm_campaign=admin_test_home",
  },
  {
    label: "Planner + Google UTM",
    href: "/plan?utm_source=google&utm_medium=cpc&utm_campaign=admin_test_planner",
  },
];

export default function CrmCustomerSearchPage() {
  const [query, setQuery] = useState("");
  const [customers, setCustomers] = useState<CrmCustomerSearchHit[]>([]);
  const [dealCount, setDealCount] = useState(0);
  const [error, setError] = useState("");
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);

  const runSearch = useCallback(async () => {
    const q = query.trim();
    if (q.length < 2) {
      setError("Enter at least 2 characters (name, email, phone, or deal number).");
      return;
    }
    setSearching(true);
    setError("");
    setSearched(true);
    try {
      const result = await searchCrmCustomers(q);
      setCustomers(result.customers);
      setDealCount(result.dealCount);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Search failed.");
      setCustomers([]);
      setDealCount(0);
    } finally {
      setSearching(false);
    }
  }, [query]);

  return (
    <CrmPage
      title="Customer search"
      description="Find traveler accounts and CRM deals. Use this to verify lead source and UTM attribution after test enquiries."
    >
      <section className="mb-6 rounded-xl border border-sky-100 bg-sky-50/60 p-4">
        <h3 className="text-sm font-semibold text-ocean">Test sourcing (open in new tab)</h3>
        <p className="mt-1 text-xs text-slate-600">
          Submit a trip plan or booking from these links, then search the email or phone you used.
          Attribution is first-touch for the browser session.
        </p>
        <ul className="mt-3 flex flex-wrap gap-2">
          {TEST_LINKS.map((item) => (
            <li key={item.href}>
              <a
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block rounded-lg border border-sky-200 bg-white px-3 py-1.5 text-xs font-semibold text-sky-700 hover:bg-sky-50"
              >
                {item.label}
              </a>
            </li>
          ))}
        </ul>
      </section>

      <form
        className="mb-6 flex flex-wrap gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          void runSearch();
        }}
      >
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Name, email, phone, or deal#…"
          className="min-w-[240px] flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm"
        />
        <button
          type="submit"
          disabled={searching}
          className="rounded-lg bg-coral px-5 py-2 text-sm font-semibold text-white hover:bg-coral-hover disabled:opacity-60"
        >
          {searching ? "Searching…" : "Search"}
        </button>
      </form>

      {error ? <p className="mb-4 text-sm text-red-600" role="alert">{error}</p> : null}

      {searched && !error ? (
        <p className="mb-4 text-sm text-slate-600">
          {customers.length} contact{customers.length === 1 ? "" : "s"} · {dealCount} matching deal
          {dealCount === 1 ? "" : "s"}
        </p>
      ) : null}

      <div className="space-y-4">
        {customers.map((customer) => (
          <article
            key={customer.key}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-semibold text-ocean">
                  {customer.fullName || "Unknown name"}
                </h3>
                <p className="mt-1 text-sm text-slate-600">
                  {customer.email ? (
                    <a className="text-sky-blue hover:underline" href={`mailto:${customer.email}`}>
                      {customer.email}
                    </a>
                  ) : (
                    "—"
                  )}
                  {customer.phone ? ` · ${customer.phone}` : ""}
                </p>
                {customer.userId ? (
                  <p className="mt-1 text-xs text-slate-500">
                    Account · wallet {formatInr(customer.balanceInr ?? 0)}
                    {customer.referralCode ? ` · referral ${customer.referralCode}` : ""}
                  </p>
                ) : (
                  <p className="mt-1 text-xs text-amber-700">No traveler account yet (deal contact only)</p>
                )}
              </div>
            </div>

            {customer.deals.length === 0 ? (
              <p className="mt-4 text-sm text-slate-500">No CRM deals for this contact.</p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="min-w-full text-left text-sm">
                  <thead className="border-b border-slate-100 text-xs text-slate-500">
                    <tr>
                      <th className="py-2 pr-4 font-medium">Deal</th>
                      <th className="py-2 pr-4 font-medium">Source</th>
                      <th className="py-2 pr-4 font-medium">UTM / landing</th>
                      <th className="py-2 pr-4 font-medium">Trip</th>
                      <th className="py-2 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {customer.deals.map((deal) => {
                      const attr = deal.attribution?.channel
                        ? deal.attribution
                        : resolveLeadAttribution({
                            sourceType: deal.sourceType,
                            attribution: deal.attribution,
                          });
                      const utmBits = [
                        attr.utmSource && `src: ${attr.utmSource}`,
                        attr.utmMedium && `med: ${attr.utmMedium}`,
                        attr.utmCampaign && `cmp: ${attr.utmCampaign}`,
                      ].filter(Boolean);
                      return (
                        <tr key={deal.id} className="border-b border-slate-50">
                          <td className="py-3 pr-4 whitespace-nowrap">
                            <Link
                              href={`/admin/crm/requests/${deal.id}`}
                              className="font-semibold text-sky-600 hover:underline"
                            >
                              DEAL-{String(deal.dealNumber).padStart(4, "0")}
                            </Link>
                            <p className="text-xs text-slate-500">{formatWhen(deal.createdAt)}</p>
                          </td>
                          <td className="py-3 pr-4">
                            <p className="font-medium text-slate-800">
                              {leadChannelLabel(attr.channel ?? "", attr.manualSource)}
                            </p>
                            <p className="text-xs capitalize text-slate-500">{deal.sourceType}</p>
                          </td>
                          <td className="py-3 pr-4 max-w-xs">
                            {utmBits.length > 0 ? (
                              <p className="text-xs text-slate-600">{utmBits.join(" · ")}</p>
                            ) : (
                              <p className="text-xs text-slate-400">—</p>
                            )}
                            {attr.landingPath ? (
                              <p className="mt-0.5 truncate text-[11px] text-slate-500" title={attr.landingPath}>
                                {attr.landingPath}
                              </p>
                            ) : null}
                          </td>
                          <td className="py-3 pr-4 text-slate-700">
                            {deal.destinationLabel || "—"}
                          </td>
                          <td className="py-3">
                            <span
                              className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${dealStatusBadgeClass(deal.status)}`}
                            >
                              {DEAL_STATUS_LABELS[deal.status] ?? deal.status}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {customer.deals[0]?.attribution ? (
              <details className="mt-3 text-xs text-slate-600">
                <summary className="cursor-pointer font-medium text-slate-500">
                  Raw attribution (latest deal)
                </summary>
                <dl className="mt-2 grid gap-1 sm:grid-cols-2">
                  {attributionDetailRows(
                    resolveLeadAttribution({
                      sourceType: customer.deals[0].sourceType,
                      attribution: customer.deals[0].attribution,
                    }),
                  ).map((row) => (
                    <div key={row.label}>
                      <dt className="text-slate-400">{row.label}</dt>
                      <dd className="break-all">{row.value}</dd>
                    </div>
                  ))}
                </dl>
              </details>
            ) : null}
          </article>
        ))}

        {searched && customers.length === 0 && !searching && !error ? (
          <p className="rounded-xl border border-slate-200 bg-white px-4 py-8 text-center text-slate-500">
            No customers or deals matched. Try another email or phone.
          </p>
        ) : null}
      </div>
    </CrmPage>
  );
}
