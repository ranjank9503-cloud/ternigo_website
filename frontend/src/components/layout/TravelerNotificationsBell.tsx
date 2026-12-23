"use client";

import {
  fetchTravelerNotifications,
  fetchTravelerUnreadNotificationCount,
  markAllTravelerNotificationsRead,
  markTravelerNotificationRead,
  type TravelerNotification,
} from "@/lib/authApi";
import { getUserToken } from "@/lib/travelerAuth";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

function formatWhen(iso: string) {
  return new Date(iso).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function openNotificationHref(href: string | null, metadata?: Record<string, unknown>) {
  if (!href) return;
  if (metadata?.external === true || href.startsWith("http")) {
    window.open(href, "_blank", "noopener,noreferrer");
    return;
  }
  window.location.href = href;
}

export default function TravelerNotificationsBell({ forceShow = false }: { forceShow?: boolean }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [signedIn, setSignedIn] = useState(Boolean(forceShow));
  const [unreadCount, setUnreadCount] = useState(0);
  const [items, setItems] = useState<TravelerNotification[]>([]);
  const [loading, setLoading] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setSignedIn(forceShow || Boolean(getUserToken()));
  }, [pathname, forceShow]);

  const refreshCount = useCallback(() => {
    if (!getUserToken()) {
      setUnreadCount(0);
      return;
    }
    fetchTravelerUnreadNotificationCount()
      .then(setUnreadCount)
      .catch(() => setUnreadCount(0));
  }, []);

  const loadPanel = useCallback(() => {
    if (!getUserToken()) return;
    setLoading(true);
    fetchTravelerNotifications(15)
      .then((data) => {
        setItems(data.notifications);
        setUnreadCount(data.unreadCount);
      })
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (signedIn) refreshCount();
  }, [pathname, refreshCount, signedIn]);

  useEffect(() => {
    if (open) loadPanel();
  }, [open, loadPanel]);

  useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent) {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [open]);

  if (!signedIn) return null;

  async function onItemClick(n: TravelerNotification) {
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
    setOpen(false);
    openNotificationHref(n.href, n.metadata);
  }

  async function onMarkAllRead() {
    try {
      await markAllTravelerNotificationsRead();
      setUnreadCount(0);
      setItems((list) => list.map((n) => ({ ...n, readAt: n.readAt ?? new Date().toISOString() })));
    } catch {
      /* ignore */
    }
  }

  return (
    <div className="relative" ref={panelRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="relative inline-flex shrink-0 rounded-full border border-slate-200/80 bg-white p-2 text-slate-700 shadow-sm transition-colors hover:border-coral/40 hover:text-coral"
        aria-label={
          unreadCount > 0 ? `Notifications, ${unreadCount} unread` : "Notifications"
        }
        aria-expanded={open}
      >
        <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden>
          <path
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
          />
        </svg>
        {unreadCount > 0 ? (
          <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-coral px-1 text-[10px] font-bold text-white">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="absolute right-0 z-50 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <p className="text-sm font-semibold text-ocean">Notifications</p>
            {unreadCount > 0 ? (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="text-xs font-semibold text-coral hover:underline"
              >
                Mark all read
              </button>
            ) : null}
          </div>
          <div className="max-h-80 overflow-y-auto">
            {loading ? (
              <p className="px-4 py-6 text-center text-sm text-slate-500">Loading…</p>
            ) : items.length === 0 ? (
              <p className="px-4 py-6 text-center text-sm text-slate-500">
                No notifications yet — trip updates will appear here.
              </p>
            ) : (
              <ul>
                {items.map((n) => (
                  <li key={n.id}>
                    <button
                      type="button"
                      onClick={() => onItemClick(n)}
                      className={`w-full border-b border-slate-50 px-4 py-3 text-left transition hover:bg-slate-50 ${
                        n.readAt ? "opacity-75" : "bg-sky-50/40"
                      }`}
                    >
                      <p className="text-sm font-semibold text-ocean">{n.title}</p>
                      <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">{n.body}</p>
                      <p className="mt-1 text-[10px] text-slate-400">{formatWhen(n.createdAt)}</p>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="border-t border-slate-100 bg-slate-50/80 px-4 py-2.5 text-center">
            <Link
              href="/account/notifications"
              onClick={() => setOpen(false)}
              className="text-xs font-semibold text-coral hover:underline"
            >
              View all notifications
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
