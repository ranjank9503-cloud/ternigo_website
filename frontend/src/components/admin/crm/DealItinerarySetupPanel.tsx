"use client";

import { createDealItinerary, crmLookupTraveler, type DealDetail } from "@/lib/adminCrmApi";
import { fetchAdminCatalog, fetchAdminItineraries } from "@/lib/adminApi";
import { parseItineraryTemplate } from "@/lib/itineraryTemplate";
import { formatInr } from "@/lib/pricing";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

type PackageOption = {
  slug: string;
  label: string;
  dayCount: number;
};

type Props = {
  dealId: string;
  destinationLabel: string;
  suggestedSlug: string;
  contactEmail?: string;
  contactPhone?: string;
  appliedReferralCode?: string;
  hasExistingOptions?: boolean;
  onUpdated: (detail: DealDetail) => void;
};

export default function DealItinerarySetupPanel({
  dealId,
  destinationLabel,
  suggestedSlug,
  contactEmail = "",
  contactPhone = "",
  appliedReferralCode = "",
  hasExistingOptions = false,
  onUpdated,
}: Props) {
  const router = useRouter();
  const [packages, setPackages] = useState<PackageOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<"template" | "scratch" | "clone">("template");
  const [packageSlug, setPackageSlug] = useState("");
  const [cloneFromBookingId, setCloneFromBookingId] = useState("");
  const [walletApplyInr, setWalletApplyInr] = useState("");
  const [walletBalanceInr, setWalletBalanceInr] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([fetchAdminCatalog(), fetchAdminItineraries()])
      .then(([catalog, templates]) => {
        const nameBySlug = new Map(
          catalog.places.map((p) => [p.slug.trim(), p.inquiryName || p.title || p.slug]),
        );
        const slugs = [
          ...new Set([
            ...catalog.places.map((p) => p.slug.trim()).filter(Boolean),
            ...Object.keys(templates),
          ]),
        ].sort();

        setPackages(
          slugs.map((slug) => ({
            slug,
            label: nameBySlug.get(slug) ?? slug,
            dayCount: parseItineraryTemplate(templates[slug]).days.length,
          })),
        );
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load packages."))
      .finally(() => setLoading(false));
  }, []);

  const rankedPackages = useMemo(() => {
    const dest = destinationLabel.trim().toLowerCase();
    const suggested = suggestedSlug.trim().toLowerCase();
    return [...packages].sort((a, b) => {
      const score = (p: PackageOption) => {
        let s = 0;
        if (suggested && p.slug === suggested) s += 100;
        if (dest && p.label.toLowerCase() === dest) s += 50;
        if (dest && p.slug.replace(/-/g, " ") === dest.replace(/\s+/g, " ")) s += 40;
        if (dest && p.label.toLowerCase().includes(dest)) s += 20;
        return s;
      };
      return score(b) - score(a);
    });
  }, [packages, destinationLabel, suggestedSlug]);

  useEffect(() => {
    if (packageSlug) return;
    const pick =
      rankedPackages.find((p) => p.slug === suggestedSlug) ?? rankedPackages[0] ?? null;
    if (pick) setPackageSlug(pick.slug);
  }, [rankedPackages, suggestedSlug, packageSlug]);

  const selected = packages.find((p) => p.slug === packageSlug);

  useEffect(() => {
    const q = contactEmail.trim() || contactPhone.trim();
    if (q.length < 3) {
      setWalletBalanceInr(null);
      return;
    }
    crmLookupTraveler(q)
      .then((hits) => {
        const match = hits.find(
          (h) =>
            (contactEmail && h.email.toLowerCase() === contactEmail.toLowerCase()) ||
            (contactPhone && h.phone.replace(/\D/g, "") === contactPhone.replace(/\D/g, "")),
        );
        setWalletBalanceInr(match?.balanceInr ?? hits[0]?.balanceInr ?? null);
      })
      .catch(() => setWalletBalanceInr(null));
  }, [contactEmail, contactPhone]);

  async function onCreate() {
    if (mode !== "clone" && !packageSlug) {
      setError("Select a package to base the itinerary on.");
      return;
    }
    if (mode === "clone" && !cloneFromBookingId.trim()) {
      setError("Enter the booking ID to copy.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const wallet = Math.round(Number(walletApplyInr) || 0);
      const result = await createDealItinerary(dealId, {
        mode,
        packageSlug: packageSlug || undefined,
        cloneFromBookingId: mode === "clone" ? cloneFromBookingId.trim() : undefined,
        walletApplyInr: wallet > 0 ? wallet : undefined,
      });
      onUpdated(result.detail);
      setBusy(false);
      if (!hasExistingOptions) {
        router.push(`/admin/bookings/${result.bookingId}?from=crm&dealId=${dealId}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create itinerary.");
      setBusy(false);
    }
  }

  return (
    <section className="mt-4 rounded-xl border border-dashed border-sky-200 bg-sky-50/50 p-4">
      <h4 className="text-sm font-semibold text-ocean">
        {hasExistingOptions ? "Add another itinerary option" : "Create itinerary for this lead"}
      </h4>
      <p className="mt-1 text-xs text-slate-600">
        {hasExistingOptions
          ? "Each option gets its own customer share link on this request."
          : "Start from an existing template or a blank day-by-day draft, then customize in the booking editor."}
      </p>

      {loading ? (
        <p className="mt-3 text-xs text-slate-500">Loading packages…</p>
      ) : (
        <>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setMode("template")}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                mode === "template"
                  ? "bg-ocean text-white"
                  : "border border-slate-200 bg-white text-slate-700"
              }`}
            >
              From existing template
            </button>
            <button
              type="button"
              onClick={() => setMode("scratch")}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                mode === "scratch"
                  ? "bg-ocean text-white"
                  : "border border-slate-200 bg-white text-slate-700"
              }`}
            >
              Start from scratch
            </button>
            <button
              type="button"
              onClick={() => setMode("clone")}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                mode === "clone"
                  ? "bg-ocean text-white"
                  : "border border-slate-200 bg-white text-slate-700"
              }`}
            >
              Copy existing booking
            </button>
          </div>

          {mode === "clone" ? (
            <label className="mt-4 block text-xs font-medium text-slate-600">
              Source booking ID
              <input
                value={cloneFromBookingId}
                onChange={(e) => setCloneFromBookingId(e.target.value)}
                placeholder="UUID from Leads & requests or admin bookings"
                className="mt-1 w-full max-w-md rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-mono"
              />
            </label>
          ) : (
            <label className="mt-4 block text-xs font-medium text-slate-600">
              Package / destination
              <select
                value={packageSlug}
                onChange={(e) => setPackageSlug(e.target.value)}
                className="mt-1 w-full max-w-md rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="">Select package…</option>
                {rankedPackages.map((p) => (
                  <option key={p.slug} value={p.slug}>
                    {p.label} ({p.slug}) · {p.dayCount} template days
                  </option>
                ))}
              </select>
            </label>
          )}

          <p className="mt-2 text-xs text-slate-500">
            {mode === "template"
              ? selected
                ? `We’ll copy the ${selected.dayCount}-day template for ${selected.label} into a new customer itinerary.`
                : "Choose which catalog package template to copy."
              : mode === "clone"
                ? "Days and route copy from the source booking; contact details stay on this lead."
                : selected
                  ? `We’ll create a single-day draft for ${selected.label}; add days and activities in the editor.`
                  : "Choose the destination package, then build the trip in the editor."}
          </p>

          {appliedReferralCode ? (
            <p className="mt-4 text-xs text-slate-600">
              Referral on this lead:{" "}
              <code className="rounded bg-white px-1.5 py-0.5 font-mono text-ocean">
                {appliedReferralCode}
              </code>
            </p>
          ) : null}

          <label className="mt-4 block max-w-xs text-xs font-medium text-slate-600">
            Deduct from wallet (₹)
            {walletBalanceInr != null ? (
              <span className="ml-1 font-normal text-slate-500">
                — balance {formatInr(walletBalanceInr)}
              </span>
            ) : null}
            <input
              type="number"
              min={0}
              value={walletApplyInr}
              onChange={(e) => setWalletApplyInr(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
            />
          </label>

          {error ? <p className="mt-3 text-xs text-red-600">{error}</p> : null}

          <button
            type="button"
            disabled={busy || (mode !== "clone" && !packageSlug) || (mode === "clone" && !cloneFromBookingId.trim())}
            onClick={onCreate}
            className="mt-4 rounded-lg bg-coral px-4 py-2 text-sm font-semibold text-white hover:bg-coral-hover disabled:opacity-60"
          >
            {busy
              ? "Creating…"
              : hasExistingOptions
                ? "Create option & open editor"
                : "Create & open itinerary editor"}
          </button>
        </>
      )}
    </section>
  );
}
