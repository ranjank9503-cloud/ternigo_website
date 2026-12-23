"use client";

import CrmBookingsList from "@/components/admin/crm/CrmBookingsList";
import CrmPage from "@/components/admin/crm/CrmPage";
import Link from "next/link";

export default function CrmBookingsPage() {
  return (
    <CrmPage
      title="Bookings"
      actions={
        <Link href="/admin/crm/departures" className="text-sm font-semibold text-[var(--crm-accent)]">
          Departures board →
        </Link>
      }
    >
      <CrmBookingsList />
    </CrmPage>
  );
}