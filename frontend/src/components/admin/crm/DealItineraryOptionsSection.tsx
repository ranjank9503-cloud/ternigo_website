"use client";

import DealItineraryOptionCard from "@/components/admin/crm/DealItineraryOptionCard";
import DealItinerarySetupPanel from "@/components/admin/crm/DealItinerarySetupPanel";
import DealCustomerItineraryPanel from "@/components/admin/crm/DealCustomerItineraryPanel";
import type { DealDetail } from "@/lib/adminCrmApi";

type Props = {
  detail: DealDetail;
  onUpdated: (detail: DealDetail) => void;
};

export default function DealItineraryOptionsSection({ detail, onUpdated }: Props) {
  const { deal } = detail;
  const options = (detail.itineraryOptions ?? []).filter((o) => o.status !== "ARCHIVED");
  const archived = (detail.itineraryOptions ?? []).filter((o) => o.status === "ARCHIVED");
  const primary = options.find((o) => o.isPrimary || o.bookingId === deal.bookingId);

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <div>
        <h3 className="text-lg font-semibold text-slate-900">Itinerary options</h3>
        <p className="mt-1 text-sm text-slate-500">
          Build multiple plans on this request. Each option has its own customer link — share them
          one at a time. Token and trip ops use the primary option.
        </p>
      </div>

      {options.length > 0 ? (
        <ul className="mt-4 space-y-3">
          {options.map((option) => (
            <li key={option.id}>
              <DealItineraryOptionCard
                option={option}
                dealId={deal.id}
                contactPhone={deal.contactPhone}
                contactName={deal.contactName}
                onUpdated={onUpdated}
              />
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-sm text-slate-500">No itineraries yet — create the first option below.</p>
      )}

      {archived.length > 0 ? (
        <p className="mt-4 text-xs text-slate-500">{archived.length} archived option(s) hidden.</p>
      ) : null}

      <DealItinerarySetupPanel
        dealId={deal.id}
        destinationLabel={deal.destinationLabel}
        suggestedSlug={
          deal.selectedPackageSlug ||
          deal.tripContext?.slots?.packageSlug ||
          deal.tripContext?.slots?.destinationSlug ||
          ""
        }
        contactEmail={deal.contactEmail}
        contactPhone={deal.contactPhone}
        appliedReferralCode={
          typeof deal.requirements?.appliedReferralCode === "string"
            ? deal.requirements.appliedReferralCode
            : ""
        }
        hasExistingOptions={options.length > 0}
        onUpdated={onUpdated}
      />

      {primary ? (
        <div className="mt-6 border-t border-slate-100 pt-6">
          <DealCustomerItineraryPanel
            bookingId={primary.bookingId}
            dealId={deal.id}
            itineraryOptionId={primary.id}
            onShareLogged={(next) => onUpdated(next)}
          />
        </div>
      ) : null}
    </section>
  );
}
