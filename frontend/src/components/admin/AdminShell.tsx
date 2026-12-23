"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { clearAdminToken } from "@/lib/adminAuth";
import {
  hasAdminPermission,
  type AdminPermission,
  type AdminSessionProfile,
} from "@/lib/adminPermissions";
import { useAdminAccess } from "@/hooks/useAdminAccess";

const navMain: { href: string; label: string; permission: AdminPermission }[] = [
  { href: "/admin", label: "Overview", permission: "overview" },
  { href: "/admin/crm/requests", label: "Open CRM", permission: "crm" },
  { href: "/admin/crm/customers", label: "Customer search", permission: "crm" },
  { href: "/admin/destinations", label: "Destinations", permission: "destinations" },
  { href: "/admin/faq", label: "FAQ", permission: "destinations" },
  { href: "/admin/seo", label: "Page SEO", permission: "destinations" },
  { href: "/admin/stays", label: "Hotels & resorts", permission: "stays" },
  { href: "/admin/leads", label: "Leads & requests", permission: "leads" },
  { href: "/admin/library", label: "Itinerary library", permission: "library" },
  { href: "/admin/itineraries", label: "Itineraries", permission: "itineraries" },
  { href: "/admin/users", label: "Team & access", permission: "users" },
];

const navPackages: {
  href: string;
  label: string;
  version: "v1" | "v2";
  permission: AdminPermission;
}[] = [
  {
    href: "/admin/packages",
    label: "Classic editor (v1)",
    version: "v1",
    permission: "packages_v1",
  },
  { href: "/admin/packages/v2", label: "Builder (v2)", version: "v2", permission: "packages_v2" },
];

/** Builder v2 + standalone itinerary editor: lock viewport; columns scroll inside. */
export function isItineraryBuilderViewportRoute(pathname: string): boolean {
  if (pathname.startsWith("/admin/packages/v2/") && pathname !== "/admin/packages/v2") {
    return true;
  }
  if (!pathname.startsWith("/admin/itineraries/")) return false;
  if (pathname === "/admin/itineraries" || pathname.startsWith("/admin/itineraries/import")) {
    return false;
  }
  return true;
}

function useDisableDocumentScroll(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const { documentElement: html, body } = document;
    const prev = {
      htmlOverflow: html.style.overflow,
      bodyOverflow: body.style.overflow,
      htmlHeight: html.style.height,
      bodyHeight: body.style.height,
      bodyOverscroll: body.style.overscrollBehavior,
    };
    html.style.overflow = "hidden";
    body.style.overflow = "hidden";
    html.style.height = "100%";
    body.style.height = "100%";
    body.style.overscrollBehavior = "none";
    return () => {
      html.style.overflow = prev.htmlOverflow;
      body.style.overflow = prev.bodyOverflow;
      html.style.height = prev.htmlHeight;
      body.style.height = prev.bodyHeight;
      body.style.overscrollBehavior = prev.bodyOverscroll;
    };
  }, [enabled]);
}

function isPackagesNavActive(pathname: string, version: "v1" | "v2", href: string) {
  if (pathname === href) return true;
  if (version === "v2") return pathname.startsWith("/admin/packages/v2/");
  return (
    pathname.startsWith("/admin/packages/v1/") ||
    (pathname.startsWith("/admin/packages/") && !pathname.startsWith("/admin/packages/v2"))
  );
}

export default function AdminShell({
  children,
  profile: profileOverride,
}: {
  children: React.ReactNode;
  profile?: AdminSessionProfile | null;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { ready, profile: accessProfile } = useAdminAccess();
  const profile = profileOverride ?? accessProfile;
  const lockViewport = ready && isItineraryBuilderViewportRoute(pathname);
  useDisableDocumentScroll(lockViewport);

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-arctic text-slate-600">
        Loading admin…
      </div>
    );
  }

  const visibleMain = navMain.filter((item) => hasAdminPermission(profile, item.permission));
  const visiblePackages = navPackages.filter((item) => hasAdminPermission(profile, item.permission));

  return (
    <div
      className={`flex bg-arctic ${
        lockViewport ? "fixed inset-0 z-0 overflow-hidden overscroll-none" : "min-h-screen"
      }`}
    >
      <aside
        className={`flex w-56 shrink-0 flex-col border-r border-slate-200 bg-white ${
          lockViewport ? "min-h-0 overflow-y-auto" : ""
        }`}
      >
        <div className="border-b border-slate-200 px-5 py-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-sky-blue">Ternigo</p>
          <h1 className="text-lg font-bold text-ocean">Admin</h1>
          {profile?.displayName && (
            <p className="mt-1 truncate text-xs text-slate-500">{profile.displayName}</p>
          )}
        </div>
        <nav className="flex flex-col gap-1 p-3">
          {visibleMain.map((item) => {
            const active =
              pathname === item.href ||
              (item.href !== "/admin" && pathname.startsWith(`${item.href}/`));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
                  active ? "bg-ocean text-white" : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
          {visiblePackages.length > 0 && (
            <div className="mt-3 border-t border-slate-100 pt-3">
              <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Packages
              </p>
              {visiblePackages.map((item) => {
                const active = isPackagesNavActive(pathname, item.version, item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`mt-0.5 block rounded-lg px-3 py-2 text-sm font-medium transition ${
                      active ? "bg-ocean text-white" : "text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>
          )}
        </nav>
        <div className="mt-auto border-t border-slate-200 p-3">
          <button
            type="button"
            onClick={() => {
              clearAdminToken();
              router.push("/admin/login");
            }}
            className="w-full rounded-lg px-3 py-2 text-left text-sm text-slate-500 hover:bg-slate-100"
          >
            Sign out
          </button>
        </div>
      </aside>

      <main
        className={`min-h-0 min-w-0 flex-1 p-4 md:p-8 ${
          lockViewport ? "flex flex-col overflow-hidden" : "overflow-y-auto"
        }`}
      >
        {children}
      </main>
    </div>
  );
}
