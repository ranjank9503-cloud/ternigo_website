"use client";

import {
  fetchAccountTrips,
  type AccountTripSummary,
  type AccountTripsGrouped,
} from "@/lib/authApi";
import BookingJourneyTimeline from "@/components/booking/BookingJourneyTimeline";
import { formatTripDateRange } from "@/lib/itineraryDates";
import { formatInr } from "@/lib/pricing";
import {
  getTravelerJourneyActiveStep,
  travelerStatusBadgeClass,
} from "@/lib/travelerTripJourney";
import Link from "next/link";
import { useEffect, useState } from "react";

const SECTIONS: {
  key: keyof AccountTripsGrouped;
  title: string;
  description: string;
}[] = [
  {
    key: "enquiry",
    title: "Waiting for Ternigo",
    description: "Enquiries we’re reviewing — status updates appear on each trip.",
  },
  {
    key: "planning",
    title: "In progress",
    description: "Submitted bookings — we check availability, then send a quote or payment link.",
  },
  {
    key: "confirmed",
    title: "Confirmed upcoming",
    description: "Trips you’ve confirmed that are still ahead on the calendar.",
  },
  {
    key: "completed",
    title: "Completed",
    description: "Past trips you took with Ternigo.",
  },
];

function TripCard({ trip }: { trip: AccountTripSummary }) {
  const dateLabel =
    trip.startDate && trip.dayCount
      ? formatTripDateRange(trip.startDate, trip.dayCount)
      : null;
  const showJourney =
    trip.phase === "enquiry" || trip.phase === "planning" || trip.phase === "confirmed";
  const journeyStep = getTravelerJourneyActiveStep({
    phase: trip.phase,
    dealStatus: trip.dealStatus,
    bookingStatus: trip.status,
  });

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-sky-blue">
            {trip.kind === "inquiry" ? "Enquiry" : "Booking"}
          </p>
          <h3 className="text-lg font-semibold text-ocean">{trip.destinationLabel}</h3>
          <p className="mt-1 text-sm text-slate-600">
            {[trip.duration, trip.travelStyle].filter(Boolean).join(" · ")}
            {trip.travelers ? ` · ${trip.travelers} travelers` : ""}
          </p>
          {dateLabel ? <p className="mt-1 text-sm font-medium text-slate-800">{dateLabel}</p> : null}
          {trip.packageLabel ? (
            <p className="mt-1 text-sm text-slate-600">Package: {trip.packageLabel}</p>
          ) : null}
          {trip.notesPreview ? (
            <p className="mt-2 text-sm text-slate-600 line-clamp-3">{trip.notesPreview}</p>
          ) : null}
          {trip.estimatedTotal != null && trip.estimatedTotal > 0 ? (
            <p className="mt-2 text-sm text-slate-700">
              Est. total {formatInr(trip.estimatedTotal)}
              {trip.walletAppliedInr != null && trip.walletAppliedInr > 0
                ? ` · ${formatInr(trip.walletAppliedInr)} from wallet`
                : ""}
            </p>
          ) : null}
          {trip.dealNumber ? (
            <p className="mt-1 text-xs text-slate-400">Ref #{trip.dealNumber}</p>
          ) : null}
        </div>
        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${travelerStatusBadgeClass(trip.phase)}`}
        >
          {trip.statusLabel}
        </span>
      </div>
      {showJourney ? (
        <div className="mt-4">
          <BookingJourneyTimeline
            activeStep={journeyStep}
            variant="compact"
          />
        </div>
      ) : null}
      {trip.portalHref ? (
        <Link
          href={trip.portalHref}
          className="mt-4 mr-4 inline-flex text-sm font-semibold text-ocean hover:underline"
        >
          Trip portal →
        </Link>
      ) : null}
      {trip.href ? (
        <Link
          href={trip.href}
          className="mt-4 inline-flex text-sm font-semibold text-coral hover:underline"
        >
          View itinerary →
        </Link>
      ) : trip.portalHref ? null : (
        <p className="mt-4 text-xs text-slate-500">
          Submitted {new Date(trip.createdAt).toLocaleDateString()}
          {trip.updatedAt && trip.updatedAt !== trip.createdAt
            ? ` · Updated ${new Date(trip.updatedAt).toLocaleDateString()}`
            : ""}
        </p>
      )}
    </article>
  );
}

function TripSection({
  title,
  description,
  trips,
}: {
  title: string;
  description: string;
  trips: AccountTripSummary[];
}) {
  if (trips.length === 0) return null;
  return (
    <section className="mt-10">
      <h2 className="text-xl font-semibold text-ocean">{title}</h2>
      <p className="mt-1 text-sm text-slate-600">{description}</p>
      <ul className="mt-4 space-y-3">
        {trips.map((trip) => (
          <li key={`${trip.kind}-${trip.id}`}>
            <TripCard trip={trip} />
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function AccountTripsPanel() {
  const [grouped, setGrouped] = useState<AccountTripsGrouped | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchAccountTrips()
      .then((data) => setGrouped(data.grouped))
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load trips."))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <p className="mt-8 text-slate-500">Loading your trips…</p>;
  }

  if (error) {
    return <p className="mt-8 text-sm text-red-600">{error}</p>;
  }

  if (!grouped) return null;

  const total =
    grouped.enquiry.length +
    grouped.planning.length +
    grouped.confirmed.length +
    grouped.completed.length;

  if (total === 0) {
    return (
      <div className="mt-8 rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center">
        <p className="font-medium text-slate-800">No trips yet</p>
        <p className="mt-2 text-sm text-slate-600">
          Start with a package or enquiry — everything linked to your email and mobile will show up
          here.
        </p>
        <Link
          href="/destinations"
          className="mt-4 inline-block rounded-full bg-coral px-5 py-2.5 text-sm font-semibold text-white hover:bg-coral-hover"
        >
          Explore destinations
        </Link>
      </div>
    );
  }

  return (
    <div>
      {SECTIONS.map((section) => (
        <TripSection
          key={section.key}
          title={section.title}
          description={section.description}
          trips={grouped[section.key]}
        />
      ))}
      {grouped.cancelled.length > 0 && (
        <TripSection
          title="Cancelled"
          description="Trips that were cancelled."
          trips={grouped.cancelled}
        />
      )}
    </div>
  );
}
