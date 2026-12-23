"use client";

import ItineraryDetailView from "@/components/booking/ItineraryDetailView";
import SharedItineraryConfirmModal from "@/components/booking/SharedItineraryConfirmModal";
import type { BookingContact, ItineraryDay, ItineraryRouteStop, ItinerarySegment } from "@/lib/api";
import { confirmSharedItinerary } from "@/lib/api";
import { getUserToken, setUserToken } from "@/lib/travelerAuth";
import type { PropertyItineraryRef } from "@/lib/itineraryPropertyRefs";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

type Props = {
  shareToken: string;
  status: string;
  contact: BookingContact;
  days: ItineraryDay[];
  segments: ItinerarySegment[];
  route: ItineraryRouteStop[];
  tripIncludes: string;
  tripExcludes?: string;
  tripNotes?: string;
  packagePrice?: number;
  quotedTotal?: number;
  travelers: number;
  durationLabel: string;
  propertyRefs?: Record<string, PropertyItineraryRef>;
  /** Headless PDF capture — hide CTAs and sticky chrome. */
  pdfPrintMode?: boolean;
};

export default function SharedItineraryView({
  shareToken,
  status,
  contact,
  propertyRefs = {},
  pdfPrintMode = false,
  ...itinerary
}: Props) {
  const router = useRouter();
  const [modalOpen, setModalOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");
  const isConfirmed = status === "confirmed";

  async function confirmWithExistingSession() {
    const token = getUserToken();
    if (!token) {
      setModalOpen(true);
      return;
    }

    setConfirming(true);
    setError("");
    try {
      const result = await confirmSharedItinerary(shareToken, null, token);
      setUserToken(result.token);
      router.push(`/booking/confirmed/${result.booking.id}?shared=1`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not confirm itinerary.");
      setModalOpen(true);
    } finally {
      setConfirming(false);
    }
  }

  function onModalSuccess(id: string) {
    setModalOpen(false);
    router.push(`/booking/confirmed/${id}?shared=1`);
  }

  if (isConfirmed && !pdfPrintMode) {
    return (
      <div className="space-y-6">
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-center">
          <p className="text-sm font-semibold text-emerald-800">Itinerary confirmed</p>
          <p className="mt-1 text-sm text-emerald-700">
            This trip is saved to your account. Our team will be in touch about availability and
            payment.
          </p>
          <Link
            href="/account"
            className="mt-4 inline-block rounded-xl bg-forest px-5 py-2.5 text-sm font-semibold text-white"
          >
            View my account
          </Link>
        </div>
        <ItineraryDetailView
          {...itinerary}
          propertyRefs={propertyRefs}
          onChange={() => {}}
          editable={false}
          eagerLoadImages={pdfPrintMode}
          pdfExportMode={pdfPrintMode}
          expandAllDaysInitially={pdfPrintMode}
        />
      </div>
    );
  }

  return (
    <>
      {error && !modalOpen ? (
        <p className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
      ) : null}
      <ItineraryDetailView
        {...itinerary}
        propertyRefs={propertyRefs}
        onChange={() => {}}
        editable={false}
        onContinue={pdfPrintMode ? undefined : confirmWithExistingSession}
        continueDisabled={confirming}
        continueLabel={confirming ? "Confirming…" : "Confirm itinerary"}
        eagerLoadImages={pdfPrintMode}
        pdfExportMode={pdfPrintMode}
        expandAllDaysInitially={pdfPrintMode}
      />
      {!pdfPrintMode ? (
        <SharedItineraryConfirmModal
          open={modalOpen}
          shareToken={shareToken}
          defaultFullName={contact.fullName}
          defaultEmail={contact.email}
          defaultPhone={contact.phone}
          onClose={() => setModalOpen(false)}
          onSuccess={onModalSuccess}
        />
      ) : null}
    </>
  );
}
