"use client";

import SiteFooter from "@/components/layout/SiteFooter";
import SiteHeader from "@/components/layout/SiteHeader";
import {
  fetchTravelerNotifications,
  markAllTravelerNotificationsRead,
  markTravelerNotificationRead,
  type TravelerNotification,
} from "@/lib/authApi";
import { getUserToken } from "@/lib/travelerAuth";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

function formatWhen(iso: string) {
  return new Date(iso).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function kindLabel(kind: string) {
  if (kind === "trip_status") return "Trip update";
  if (kind === "booking") return "Booking";
  if (kind === "payment") return "Payment";
  if (kind === "wallet") return "Wallet";
  return "Update";
}

export default function NotificationsPage() {
  const router = useRouter();
  const [items, setItems] = useState<TravelerNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!getUserToken()) {
      router.replace("/login?next=/account/notifications");
      return;
    }
    fetchTravelerNotifications(100)
      .then((data) => {
        setItems(data.notifications);
        setUnreadCount(data.unreadCount);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load."))
      .finally(() => setLoading(false));
  }, [router]);

  async function onOpen(n: TravelerNotification) {
    if (!n.readAt) {
      try {
        await markTravelerNotificationRead(n.id);
        setUnreadCount((c) => Math.max(0, c - 1));
        setItems((list) =>
          list.map((x) => (x.id === n.id ? { ...x, readAt: new Date().toISOString() } : x)),
        );
      } catch {
        /* ignore */
      }
    }
    if (!n.href) return;
    if (n.metadata?.external === true || n.href.startsWith("http")) {
      window.open(n.href, "_blank", "noopener,noreferrer");
      return;
    }
    router.push(n.href);
  }

  async function onMarkAll() {
    try {
      await markAllTravelerNotificationsRead();
      setUnreadCount(0);
      setItems((list) =>
        list.map((n) => ({ ...n, readAt: n.readAt ?? new Date().toISOString() })),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not mark read.");
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-arctic">
      <SiteHeader variant="light" />
      <main className="mx-auto w-full max-w-2xl flex-1 px-6 py-12">
        <Link href="/account" className="text-sm font-medium text-coral hover:underline">
          ← Back to account
        </Link>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-3xl font-semibold text-ocean">Notifications</h1>
            <p className="mt-2 text-slate-600">
              Trip status, quotes, payments, and wallet updates in one place.
            </p>
          </div>
          {unreadCount > 0 ? (
            <button
              type="button"
              onClick={onMarkAll}
              className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-ocean hover:border-coral"
            >
              Mark all read
            </button>
          ) : null}
        </div>

        {loading ? (
          <p className="mt-10 text-slate-500">Loading…</p>
        ) : error ? (
          <p className="mt-10 text-sm text-red-600">{error}</p>
        ) : items.length === 0 ? (
          <div className="mt-10 rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center">
            <p className="font-medium text-slate-800">Nothing here yet</p>
            <p className="mt-2 text-sm text-slate-600">
              When you book a trip or we update your quote, you&apos;ll see it here.
            </p>
            <Link
              href="/destinations"
              className="mt-4 inline-block rounded-full bg-coral px-5 py-2.5 text-sm font-semibold text-white"
            >
              Explore destinations
            </Link>
          </div>
        ) : (
          <ul className="mt-8 space-y-2">
            {items.map((n) => (
              <li key={n.id}>
                <button
                  type="button"
                  onClick={() => onOpen(n)}
                  className={`w-full rounded-xl border bg-white p-4 text-left shadow-sm transition hover:border-sky-200 ${
                    n.readAt ? "border-slate-100" : "border-sky-200 bg-sky-50/30"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-600">
                      {kindLabel(n.kind)}
                    </span>
                    <time className="text-xs text-slate-400">{formatWhen(n.createdAt)}</time>
                  </div>
                  <p className="mt-2 text-base font-semibold text-ocean">{n.title}</p>
                  <p className="mt-1 text-sm text-slate-600">{n.body}</p>
                  {n.href ? (
                    <p className="mt-2 text-xs font-semibold text-coral">
                      {n.metadata?.external ? "Open payment link →" : "View details →"}
                    </p>
                  ) : null}
                </button>
              </li>
            ))}
          </ul>
        )}
      </main>
      <SiteFooter destinations={[]} />
    </div>
  );
}
