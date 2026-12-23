"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import CrmNewLeadDrawer from "@/components/admin/crm/CrmNewLeadDrawer";
import { clearAdminToken } from "@/lib/adminAuth";
import { hasAdminPermission } from "@/lib/adminPermissions";
import { useAdminAccess } from "@/hooks/useAdminAccess";
import { resolveCrmRole } from "@/lib/crm/crmRole";
import CrmSidebar from "@/components/admin/crm/CrmSidebar";
import CrmTopBar from "@/components/admin/crm/CrmTopBar";
import CrmMobileNav from "@/components/admin/crm/CrmMobileNav";

export default function CrmAppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { ready, profile } = useAdminAccess();
  const [leadDrawerOpen, setLeadDrawerOpen] = useState(false);

  if (!ready) {
    return (
      <div className="crm-root flex min-h-screen items-center justify-center">
        <p className="crm-muted">Loading CRM…</p>
      </div>
    );
  }

  if (!profile || !hasAdminPermission(profile, "crm")) {
    return (
      <div className="crm-root flex min-h-screen flex-col items-center justify-center gap-3">
        <p className="crm-muted">You do not have CRM access.</p>
        <Link href="/admin" className="font-semibold text-[var(--crm-ocean)] hover:underline">
          Back to admin
        </Link>
      </div>
    );
  }

  const role = resolveCrmRole(profile);

  return (
    <div className="crm-root flex min-h-screen flex-wrap">
      <CrmSidebar role={role} profile={profile} pathname={pathname} />

      <div className="flex min-w-[560px] flex-[999_1_560px] flex-col">
        <CrmTopBar role={role} onNewLead={() => setLeadDrawerOpen(true)} />
        <CrmNewLeadDrawer open={leadDrawerOpen} onClose={() => setLeadDrawerOpen(false)} />
        <CrmMobileNav role={role} pathname={pathname} />

        <main className="box-border flex w-full max-w-[1240px] flex-col gap-6 p-4 lg:p-8">
          {children}
        </main>

        <footer className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-[var(--crm-line)] px-4 py-3 text-sm lg:px-8">
          <Link href="/admin" className="crm-muted font-medium hover:text-[var(--crm-ink)]">
            ← Site admin
          </Link>
          <button
            type="button"
            onClick={() => {
              clearAdminToken();
              router.push("/admin/login");
            }}
            className="crm-muted font-medium hover:text-[var(--crm-ink)]"
          >
            Sign out
          </button>
        </footer>
      </div>
    </div>
  );
}