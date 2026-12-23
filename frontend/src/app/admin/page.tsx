"use client";

import AdminShell from "@/components/admin/AdminShell";
import { fetchAdminSummary, type AdminSummary } from "@/lib/adminApi";
import { useEffect, useState } from "react";

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-1 text-3xl font-bold text-ocean">{value}</p>
    </div>
  );
}

export default function AdminOverviewPage() {
  const [summary, setSummary] = useState<AdminSummary | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchAdminSummary()
      .then(setSummary)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load."));
  }, []);

  return (
    <AdminShell>
      <div className="mx-auto max-w-5xl">
        <h2 className="text-2xl font-bold text-ocean">Overview</h2>
        <p className="mt-1 text-slate-600">Customer leads, booking requests, and catalog at a glance.</p>

        {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

        {summary && (
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <StatCard label="Trip plan inquiries" value={summary.inquiryCount} />
            <StatCard label="Booking requests" value={summary.bookingCount} />
            <StatCard label="Pending bookings" value={summary.pendingBookings} />
            <StatCard label="Packages" value={summary.packageCount} />
            <StatCard label="Itinerary templates" value={summary.itineraryCount} />
          </div>
        )}
      </div>
    </AdminShell>
  );
}
