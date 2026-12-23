"use client";

import TravelerNotificationsBell from "@/components/layout/TravelerNotificationsBell";
import { fetchCurrentTraveler } from "@/lib/authApi";
import { clearUserToken, getUserToken } from "@/lib/travelerAuth";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function SiteHeaderAuth() {
  const router = useRouter();
  const pathname = usePathname();
  const [name, setName] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    const token = getUserToken();
    if (!token) {
      setName(null);
      setChecked(true);
      return;
    }
    fetchCurrentTraveler()
      .then((user) => setName(user?.fullName?.split(" ")[0] ?? null))
      .catch(() => setName(null))
      .finally(() => setChecked(true));
  }, [pathname]);

  if (!checked) {
    return <span className="hidden h-9 w-16 sm:inline-block" aria-hidden />;
  }

  if (name) {
    return (
      <div className="flex items-center gap-1 sm:gap-3">
        <TravelerNotificationsBell forceShow />
        <Link
          href="/account"
          className="hidden text-sm font-semibold text-slate-700 transition-colors hover:text-coral sm:inline"
        >
          Hi, {name}
        </Link>
        <Link
          href="/account"
          className="text-sm font-semibold text-slate-700 transition-colors hover:text-coral sm:hidden"
          aria-label="Your account"
        >
          Account
        </Link>
        <button
          type="button"
          onClick={() => {
            clearUserToken();
            setName(null);
            router.refresh();
          }}
          className="hidden text-sm text-slate-500 hover:text-slate-800 sm:inline"
        >
          Sign out
        </button>
      </div>
    );
  }

  return (
    <div className="hidden items-center gap-4 sm:flex">
      <Link href="/login" className="text-sm font-medium text-slate-600 transition-colors hover:text-coral">
        Sign in
      </Link>
      <Link
        href="/signup"
        className="rounded-full border border-slate-200 px-4 py-2 text-sm font-semibold text-ocean transition-colors hover:border-coral hover:text-coral"
      >
        Sign up
      </Link>
    </div>
  );
}
