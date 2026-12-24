"use client";

import AccountTripsPanel from "@/components/account/AccountTripsPanel";
import AccountWalletPanel from "@/components/account/AccountWalletPanel";
import TravelerNotificationsBell from "@/components/layout/TravelerNotificationsBell";
import SiteFooter from "@/components/layout/SiteFooter";
import SiteHeader from "@/components/layout/SiteHeader";
import { fetchCurrentTraveler } from "@/lib/authApi";
import { clearUserToken, type TravelerUser } from "@/lib/travelerAuth";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function AccountPage() {
  const router = useRouter();
  const [user, setUser] = useState<TravelerUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchCurrentTraveler()
      .then((profile) => {
        if (!profile) {
          router.replace("/login?next=/account");
          return;
        }
        setUser(profile);
      })
      .finally(() => setLoading(false));
  }, [router]);

  function signOut() {
    clearUserToken();
    router.push("/");
  }

  return (
    <div className="flex min-h-screen flex-col bg-arctic">
      <SiteHeader variant="light" />
      <main className="mx-auto w-full max-w-4xl flex-1 px-6 py-12">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-semibold text-ocean">Your account</h1>
          </div>
          {user ? (
            <div className="flex items-center gap-2">
              <TravelerNotificationsBell forceShow />
              <Link
                href="/trips/traveller-details"
                className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-ocean shadow-sm hover:border-coral"
              >
                Traveller details
              </Link>
              <Link
                href="/account/notifications"
                className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-ocean shadow-sm hover:border-coral"
              >
                Notifications
              </Link>
            </div>
          ) : null}
        </div>

        {loading ? (
          <p className="mt-8 text-slate-500">Loading…</p>
        ) : user ? (
          <>
            <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <dl className="grid gap-4 text-sm sm:grid-cols-3">
                <div>
                  <dt className="text-slate-500">Name</dt>
                  <dd className="font-semibold text-slate-900">{user.fullName}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Email</dt>
                  <dd className="font-medium text-slate-800">{user.email}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Mobile</dt>
                  <dd className="font-medium text-slate-800">{user.phone}</dd>
                </div>
                {user.referralCode ? (
                  <div className="sm:col-span-3">
                    <dt className="text-slate-500">Your referral code</dt>
                    <dd className="mt-1 flex flex-wrap items-center gap-2">
                      <code className="rounded-lg bg-slate-100 px-3 py-1.5 text-sm font-semibold tracking-wide text-ocean">
                        {user.referralCode}
                      </code>
                      <button
                        type="button"
                        onClick={() => navigator.clipboard.writeText(user.referralCode ?? "")}
                        className="text-sm font-medium text-sky-blue hover:underline"
                      >
                        Copy
                      </button>
                    </dd>
                    <p className="mt-1 text-xs text-slate-500">
                      Share this code with friends — your agent can apply it when they book with Ternigo.
                    </p>
                  </div>
                ) : null}
              </dl>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href="/destinations"
                  className="rounded-full bg-coral px-5 py-2.5 text-sm font-semibold text-white hover:bg-coral-hover"
                >
                  Plan a trip
                </Link>
                <button
                  type="button"
                  onClick={signOut}
                  className="rounded-full border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Sign out
                </button>
              </div>
            </div>

            <AccountWalletPanel />
            <AccountTripsPanel />
          </>
        ) : null}
      </main>
      <SiteFooter />
    </div>
  );
}
