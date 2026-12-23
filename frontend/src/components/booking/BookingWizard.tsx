"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import BookingStepper from "@/components/booking/BookingStepper";
import ItineraryDetailView from "@/components/booking/ItineraryDetailView";
import PackageMarketingGallery from "@/components/booking/PackageMarketingGallery";
import ItineraryReviewList from "@/components/booking/ItineraryReviewList";
import FadeIn from "@/components/motion/FadeIn";
import type {
  DestinationSummary,
  ItineraryDay,
  ItineraryRouteStop,
  ItinerarySegment,
  SiteCatalog,
} from "@/lib/api";
import ItineraryPriceSummary from "@/components/booking/ItineraryPriceSummary";
import BookingJourneyTimeline from "@/components/booking/BookingJourneyTimeline";
import TravelerCountSelect from "@/components/booking/TravelerCountSelect";
import { getAttributionPayload } from "@/lib/attribution";
import { fetchItinerary, fetchPropertiesForDestination, submitBooking } from "@/lib/api";
import { fetchCurrentTraveler, fetchTravelerWallet } from "@/lib/authApi";
import { getUserToken } from "@/lib/travelerAuth";
import { enrichPropertyRefsForItinerary } from "@/lib/itineraryPropertyEnrichment";
import type { PropertyItineraryRef } from "@/lib/itineraryPropertyRefs";
import { bookingDurationsForDestination, durationToDayCount } from "@/lib/duration";
import { clampParty, emptyParty, formatPartySummary, partyTravelerTotal } from "@/lib/bookingParty";
import { packagePriceBasisShort } from "@/lib/packageCatalogMeta";
import { computeItineraryTotal, formatInr } from "@/lib/pricing";
import { formatTripDateRange, todayIso, withItineraryDates } from "@/lib/itineraryDates";

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-ocean focus:border-coral focus:outline-none";

type BookingWizardProps = {
  destination: DestinationSummary;
  catalog: SiteCatalog;
};

export default function BookingWizard({ destination, catalog }: BookingWizardProps) {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [travelStyle, setTravelStyle] = useState(catalog.travelStyles[0] ?? "");
  const durationOptions = useMemo(
    () => bookingDurationsForDestination(destination, catalog.durations),
    [destination.itineraryDayCount, destination.slug, catalog.durations],
  );
  const [duration, setDuration] = useState(durationOptions[0] ?? "");

  useEffect(() => {
    if (durationOptions.length && !durationOptions.includes(duration)) {
      setDuration(durationOptions[0]);
    }
  }, [destination.slug, duration, durationOptions]);
  const [startDate, setStartDate] = useState(todayIso());
  const [party, setParty] = useState(emptyParty);
  const travelers = partyTravelerTotal(party);
  const [days, setDays] = useState<ItineraryDay[]>([]);
  const [segments, setSegments] = useState<ItinerarySegment[]>([]);
  const [route, setRoute] = useState<ItineraryRouteStop[]>([]);
  const [tripIncludes, setTripIncludes] = useState("");
  const [tripExcludes, setTripExcludes] = useState("");
  const [tripNotes, setTripNotes] = useState("");
  const [packagePrice, setPackagePrice] = useState<number | undefined>(destination.packagePrice);
  const [itineraryLoading, setItineraryLoading] = useState(false);
  const [itineraryError, setItineraryError] = useState("");
  const [stepError, setStepError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [propertyRefs, setPropertyRefs] = useState<Record<string, PropertyItineraryRef>>({});
  const [walletBalanceInr, setWalletBalanceInr] = useState(0);
  const [useWallet, setUseWallet] = useState(false);
  const [walletLoading, setWalletLoading] = useState(false);

  const [contact, setContact] = useState({
    fullName: "",
    email: "",
    phone: "",
    notes: "",
  });

  useEffect(() => {
    if (step !== 1) return;

    let cancelled = false;
    setItineraryLoading(true);
    setItineraryError("");

    Promise.all([
      fetchItinerary(destination.slug, duration, startDate),
      fetchPropertiesForDestination(destination.slug).catch(() => []),
    ])
      .then(async ([data, properties]) => {
        if (!cancelled) {
          const dated = withItineraryDates(data.days, startDate);
          setDays(dated);
          setSegments(data.segments ?? []);
          setRoute(data.route ?? []);
          setTripIncludes(data.tripIncludes ?? "");
          setTripExcludes(data.tripExcludes ?? "");
          setTripNotes(data.tripNotes ?? "");
          setPackagePrice(data.packagePrice ?? destination.packagePrice);
          setPropertyRefs(await enrichPropertyRefsForItinerary(properties, dated));
        }
      })
      .catch(() => {
        if (!cancelled) setItineraryError("Could not load itinerary. Please try again.");
      })
      .finally(() => {
        if (!cancelled) setItineraryLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [step, destination.slug, destination.packagePrice, duration, startDate]);

  useEffect(() => {
    if (step !== 3) return;
    let cancelled = false;
    setWalletLoading(true);
    Promise.all([
      fetchCurrentTraveler().catch(() => null),
      fetchTravelerWallet().catch(() => null),
    ])
      .then(([traveler, wallet]) => {
        if (cancelled) return;
        if (traveler) {
          setContact((c) => ({
            ...c,
            fullName: c.fullName || traveler.fullName,
            email: c.email || traveler.email,
            phone: c.phone || traveler.phone,
          }));
        }
        if (wallet) {
          setWalletBalanceInr(wallet.balanceInr);
          if (wallet.balanceInr > 0) setUseWallet(true);
        } else {
          setWalletBalanceInr(0);
          setUseWallet(false);
        }
      })
      .finally(() => {
        if (!cancelled) setWalletLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [step]);

  async function goToTripDetails() {
    setStepError("");
    if (!days.length) {
      setStepError("Your itinerary is still loading. Please wait a moment.");
      return;
    }
    setStep(2);
  }

  async function goToBooking() {
    setStepError("");
    if (!travelStyle || !duration || travelers < 1) return;
    if (!startDate) {
      setStepError("Please choose a trip start date so we can date each day on your itinerary.");
      return;
    }

    const neededDays = durationToDayCount(duration);
    if (neededDays !== days.length) {
      setItineraryLoading(true);
      setItineraryError("");
      try {
        const [data, properties] = await Promise.all([
          fetchItinerary(destination.slug, duration, startDate),
          fetchPropertiesForDestination(destination.slug).catch(() => []),
        ]);
        setDays(withItineraryDates(data.days, startDate));
        setSegments(data.segments ?? []);
        setRoute(data.route ?? []);
        setTripIncludes(data.tripIncludes ?? "");
        setTripExcludes(data.tripExcludes ?? "");
        setTripNotes(data.tripNotes ?? "");
        setPackagePrice(data.packagePrice ?? destination.packagePrice);
        const dated = withItineraryDates(data.days, startDate);
        setPropertyRefs(await enrichPropertyRefsForItinerary(properties, dated));
      } catch {
        setStepError("Could not reload itinerary for this duration. Please try again.");
        setItineraryLoading(false);
        return;
      }
      setItineraryLoading(false);
    } else {
      setDays((current) => withItineraryDates(current, startDate));
    }

    setStep(3);
  }

  async function confirmBooking(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setSubmitError("");

    try {
      const { total } = computeItineraryTotal(packagePrice, days, {
        packagePriceBasis: destination.packagePriceBasis,
        travelers,
        partyPricingConfirmed: true,
      });
      const walletApplyInr =
        useWallet && walletBalanceInr > 0 && total > 0
          ? Math.min(walletBalanceInr, Math.round(total))
          : 0;
      const token = getUserToken();
      if (walletApplyInr > 0 && !token) {
        setSubmitError("Sign in to use wallet balance on this booking.");
        setSubmitting(false);
        return;
      }
      const result = await submitBooking(
        {
          destinationSlug: destination.slug,
          travelStyle,
          duration,
          startDate: startDate || undefined,
          travelers,
          party: clampParty(party),
          days,
          segments,
          route,
          tripIncludes,
          tripExcludes,
          tripNotes,
          contact,
          packagePrice,
          estimatedTotal: total > 0 ? total : undefined,
          walletApplyInr: walletApplyInr > 0 ? walletApplyInr : undefined,
          attribution: { ...getAttributionPayload(), channel: "booking" },
        },
        { authToken: token },
      );
      router.push(`/booking/confirmed/${result.id}`);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Booking failed.");
      setSubmitting(false);
    }
  }

  const totalRequests = days.reduce((sum, day) => sum + day.customRequests.length, 0);
  const tripRange = startDate ? formatTripDateRange(startDate, days.length || durationToDayCount(duration)) : null;
  const priceTotals = computeItineraryTotal(packagePrice, days, {
    packagePriceBasis: destination.packagePriceBasis,
    travelers,
    partyPricingConfirmed: step >= 2,
  });
  const walletApplyPreview =
    useWallet && walletBalanceInr > 0 && priceTotals.total > 0
      ? Math.min(walletBalanceInr, Math.round(priceTotals.total))
      : 0;
  const dueAfterWallet =
    priceTotals.total > 0 ? Math.max(0, Math.round(priceTotals.total) - walletApplyPreview) : 0;

  return (
    <div>
      <FadeIn>
        <BookingStepper currentStep={step} />
      </FadeIn>

      {step === 1 && (
        <div key="step-1" className="motion-safe:animate-fade-in-up">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-slate-600">
              Using default dates for now — you&apos;ll confirm travel style, dates, and party on the
              next step.
            </p>
            <Link
              href={`/book/${destination.slug}`}
              className="text-sm font-semibold text-forest hover:underline"
            >
              Back to package
            </Link>
          </div>

          {itineraryLoading && (
            <div className="rounded-2xl border border-stone-200 bg-white p-10 text-center shadow-sm">
              <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-2 border-stone-200 border-t-forest" />
              <p className="text-stone-600">Building your dated itinerary…</p>
            </div>
          )}
          {itineraryError && (
            <p
              className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
              role="alert"
            >
              {itineraryError}
            </p>
          )}
          {!itineraryLoading && !itineraryError && days.length > 0 && (
            <>
            <PackageMarketingGallery
              className="mb-6"
              title={destination.title}
              coverImage={destination.image}
              gallery={destination.gallery}
            />
            <ItineraryDetailView
              days={days}
              segments={segments}
              route={route}
              tripIncludes={tripIncludes}
              tripExcludes={tripExcludes}
              tripNotes={tripNotes}
              packagePrice={packagePrice}
              packagePriceBasis={destination.packagePriceBasis}
              travelers={travelers}
              durationLabel={duration}
              propertyRefs={propertyRefs}
              onChange={setDays}
              onContinue={goToTripDetails}
              continueDisabled={!days.length}
              continueLabel="Continue to trip details"
            />
            </>
          )}

          {stepError ? (
            <p className="mt-4 text-sm font-medium text-red-600" role="alert">
              {stepError}
            </p>
          ) : null}

          <div className="mt-10 flex flex-wrap gap-3 lg:hidden">
            <button
              type="button"
              disabled={!days.length || itineraryLoading}
              onClick={goToTripDetails}
              className="rounded-xl bg-forest px-6 py-3 text-sm font-semibold text-white shadow-md hover:bg-forest-light disabled:opacity-50"
            >
              Continue to trip details
            </button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div
          key="step-2"
          className="motion-safe:animate-fade-in-up rounded-3xl border border-slate-100 bg-white p-6 shadow-lg shadow-sky-blue/5 sm:p-8"
        >
          <h1 className="mb-2 text-2xl font-bold text-ocean">Plan your {destination.inquiryName} trip</h1>
          <p className="mb-8 text-sm text-slate-600">{destination.description}</p>
          {destination.packagePrice ? (
            <p className="mb-6 text-sm font-semibold text-ocean">
              Package from {formatInr(destination.packagePrice)}{" "}
              {packagePriceBasisShort(destination.packagePriceBasis)}{" "}
              <span className="font-normal text-slate-500">(add-ons extra)</span>
            </p>
          ) : null}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-2 block text-xs font-semibold tracking-wider text-slate-500 uppercase">
                Travel style
              </label>
              <select
                value={travelStyle}
                onChange={(e) => setTravelStyle(e.target.value)}
                className={inputClass}
              >
                {catalog.travelStyles.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-2 block text-xs font-semibold tracking-wider text-slate-500 uppercase">
                Duration
              </label>
              <select
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                className={inputClass}
              >
                {durationOptions.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-xs text-slate-500">
                ~{durationToDayCount(duration)} days in your timeline
                {durationToDayCount(duration) !== days.length && days.length > 0
                  ? " · will reload your itinerary when you continue"
                  : ""}
              </p>
            </div>
            <div>
              <label className="mb-2 block text-xs font-semibold tracking-wider text-slate-500 uppercase">
                Trip start date
              </label>
              <input
                type="date"
                required
                min={todayIso()}
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className={inputClass}
              />
              {startDate && (
                <p className="mt-1 text-xs text-sky-blue">
                  Itinerary will run ~{durationToDayCount(duration)} days from this date
                </p>
              )}
            </div>
            <div className="md:col-span-2">
              <p className="mb-2 text-xs font-semibold tracking-wider text-slate-500 uppercase">
                Who&apos;s travelling?
              </p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {(
                  [
                    ["adults", "Adults", 1, 20],
                    ["children", "Children (2–12)", 0, 20],
                    ["infants", "Infants (under 2)", 0, 20],
                    ["pets", "Pets", 0, 10],
                  ] as const
                ).map(([key, label, min, max]) => (
                  <TravelerCountSelect
                    key={key}
                    label={label}
                    min={min}
                    max={max}
                    value={party[key]}
                    inputClass={inputClass}
                    onChange={(n) =>
                      setParty((prev) =>
                        clampParty({
                          ...prev,
                          [key]: n,
                        }),
                      )
                    }
                  />
                ))}
              </div>
              <p className="mt-2 text-xs text-slate-500">
                {formatPartySummary(party)} · {travelers} traveller{travelers === 1 ? "" : "s"} in
                total (max 20)
              </p>
            </div>
          </div>

          {stepError && (
            <p className="mt-4 text-sm font-medium text-red-600" role="alert">
              {stepError}
            </p>
          )}

          {itineraryLoading ? (
            <p className="mt-4 text-sm text-slate-600">Updating itinerary…</p>
          ) : null}

          <div className="mt-8 flex flex-wrap gap-3">
            <button
              type="button"
              disabled={itineraryLoading}
              onClick={goToBooking}
              className="rounded-xl bg-coral px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-coral/30 transition-all hover:bg-coral-hover motion-safe:hover:scale-[1.02] active:scale-[0.98] disabled:opacity-60"
            >
              Continue to booking
            </button>
            <button
              type="button"
              onClick={() => setStep(1)}
              className="rounded-xl border border-slate-200 px-6 py-3 text-sm font-semibold text-ocean hover:bg-arctic"
            >
              Back to itinerary
            </button>
          </div>
        </div>
      )}

      {step === 3 && (
        <form
          key="step-3"
          onSubmit={confirmBooking}
          className="motion-safe:animate-fade-in-up grid grid-cols-1 gap-8 lg:grid-cols-5"
        >
          <div className="lg:col-span-3 rounded-3xl border border-slate-100 bg-white p-6 shadow-lg shadow-sky-blue/5 sm:p-8">
            <h2 className="mb-6 text-2xl font-bold text-ocean">Confirm your booking</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-2 block text-xs font-semibold tracking-wider text-slate-500 uppercase">
                  Full name
                </label>
                <input
                  required
                  value={contact.fullName}
                  onChange={(e) => setContact((c) => ({ ...c, fullName: e.target.value }))}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="mb-2 block text-xs font-semibold tracking-wider text-slate-500 uppercase">
                  Email
                </label>
                <input
                  required
                  type="email"
                  value={contact.email}
                  onChange={(e) => setContact((c) => ({ ...c, email: e.target.value }))}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="mb-2 block text-xs font-semibold tracking-wider text-slate-500 uppercase">
                  Phone
                </label>
                <input
                  required
                  type="tel"
                  value={contact.phone}
                  onChange={(e) => setContact((c) => ({ ...c, phone: e.target.value }))}
                  className={inputClass}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-2 block text-xs font-semibold tracking-wider text-slate-500 uppercase">
                  Anything else for our team?
                </label>
                <textarea
                  rows={3}
                  value={contact.notes}
                  onChange={(e) => setContact((c) => ({ ...c, notes: e.target.value }))}
                  className={inputClass}
                />
              </div>
            </div>

            {priceTotals.total > 0 && (
              <div className="mt-6 rounded-xl border border-slate-200 bg-arctic/60 p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Ternigo wallet
                </p>
                {walletLoading ? (
                  <p className="mt-2 text-sm text-slate-500">Checking wallet…</p>
                ) : walletBalanceInr > 0 ? (
                  <label className="mt-3 flex cursor-pointer items-start gap-3">
                    <input
                      type="checkbox"
                      className="mt-1 h-4 w-4 rounded border-slate-300 text-coral focus:ring-coral"
                      checked={useWallet}
                      onChange={(e) => setUseWallet(e.target.checked)}
                    />
                    <span className="text-sm text-slate-700">
                      Apply up to <strong>{formatInr(walletApplyPreview)}</strong> from your wallet
                      (balance {formatInr(walletBalanceInr)}). Remaining{" "}
                      <strong>{formatInr(dueAfterWallet)}</strong> due after our team confirms
                      availability.
                    </span>
                  </label>
                ) : (
                  <p className="mt-2 text-sm text-slate-600">
                    {getUserToken()
                      ? "No wallet balance yet — credits from refunds or promotions appear here."
                      : "Sign in to use wallet credits on this booking."}
                    {!getUserToken() ? (
                      <Link href="/login" className="ml-1 font-semibold text-coral hover:underline">
                        Sign in
                      </Link>
                    ) : null}
                  </p>
                )}
              </div>
            )}

            {submitError && (
              <p className="mt-4 text-sm font-medium text-red-600" role="alert">{submitError}</p>
            )}

            <div className="mt-8 flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={submitting}
                className="rounded-xl bg-coral px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-coral/30 hover:bg-coral-hover disabled:opacity-70"
              >
                {submitting ? "Submitting…" : "Submit booking request"}
              </button>
              <button
                type="button"
                onClick={() => setStep(2)}
                className="rounded-xl border border-slate-200 px-6 py-3 text-sm font-semibold text-ocean hover:bg-arctic"
              >
                Back to trip details
              </button>
            </div>

            <div className="mt-6">
              <ItineraryPriceSummary
                packagePrice={packagePrice}
                days={days}
                compact
                travelers={travelers}
                packagePriceBasis={destination.packagePriceBasis}
                partyPricingConfirmed
              />
            </div>

            <ItineraryReviewList days={days} />

            <BookingJourneyTimeline activeStep={0} className="mt-6" />

            <p className="mt-4 text-xs text-slate-500">
              No payment on this step. After you submit, we check availability, then email or
              WhatsApp you a revised quote or payment link — usually within one business day.
            </p>
          </div>

          <aside className="lg:col-span-2 rounded-3xl border border-slate-100 bg-ocean p-6 text-white shadow-xl shadow-ocean/20 motion-safe:lg:sticky motion-safe:lg:top-28 motion-safe:lg:self-start">
            <h3 className="mb-4 text-lg font-bold">Trip summary</h3>
            <dl className="space-y-3 text-sm">
              <div>
                <dt className="text-slate-400">Package</dt>
                <dd className="font-semibold">{destination.inquiryName}</dd>
              </div>
              <div>
                <dt className="text-slate-400">Style</dt>
                <dd className="font-semibold">{travelStyle}</dd>
              </div>
              <div>
                <dt className="text-slate-400">Duration</dt>
                <dd className="font-semibold">{duration}</dd>
              </div>
              {tripRange && (
                <div>
                  <dt className="text-slate-400">Travel dates</dt>
                  <dd className="font-semibold">{tripRange}</dd>
                </div>
              )}
              <div>
                <dt className="text-slate-400">Travelers</dt>
                <dd className="font-semibold">{formatPartySummary(party)}</dd>
              </div>
              <div>
                <dt className="text-slate-400">Timeline</dt>
                <dd className="font-semibold">{days.length} days · {totalRequests} custom requests</dd>
              </div>
              {priceTotals.total > 0 ? (
                <div className="border-t border-white/10 pt-3 space-y-2">
                  <div>
                    <dt className="text-slate-400">Estimated total</dt>
                    <dd className="price-amount-lg text-sky-blue">{formatInr(priceTotals.total)}</dd>
                  </div>
                  {walletApplyPreview > 0 ? (
                    <>
                      <div>
                        <dt className="text-slate-400">Wallet</dt>
                        <dd className="font-semibold text-emerald-300">
                          −{formatInr(walletApplyPreview)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-400">Due later</dt>
                        <dd className="font-semibold">{formatInr(dueAfterWallet)}</dd>
                      </div>
                    </>
                  ) : null}
                </div>
              ) : null}
            </dl>
          </aside>
        </form>
      )}
    </div>
  );
}
