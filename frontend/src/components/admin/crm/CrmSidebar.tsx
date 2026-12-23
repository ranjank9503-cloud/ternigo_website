"use client";

import Link from "next/link";
import TernigoLogo from "@/components/brand/TernigoLogo";
import CrmNavIcon from "@/components/admin/crm/CrmNavIcon";
import { crmActiveNavId, crmNavSectionsForRole } from "@/lib/crm/crmNavConfig";
import { crmRoleLabel, type CrmRole } from "@/lib/crm/crmRole";
import type { AdminSessionProfile } from "@/lib/adminPermissions";

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

export default function CrmSidebar({
  role,
  profile,
  pathname,
}: {
  role: CrmRole;
  profile: AdminSessionProfile;
  pathname: string;
}) {
  const activeId = crmActiveNavId(pathname, role);
  const sections = crmNavSectionsForRole(role);

  return (
    <nav
      aria-label="Main"
      className="crm-sidebar box-border flex w-[var(--crm-sidebar)] shrink-0 flex-col gap-1 border-r border-[var(--crm-line)] bg-[var(--crm-raised)] px-4 py-6 max-lg:hidden"
    >
      <div className="crm-logo-wrap mb-6 ml-3">
        <TernigoLogo href="/admin/crm" wrapperClassName="block" className="h-auto w-[150px]" />
      </div>

      {sections.map((section, idx) => {
        if (section.type === "me") {
          return (
            <div key={`me-${idx}`}>
              <div className="crm-nav-section">ME</div>
              {section.items.map((item) => (
                <Link
                  key={item.id}
                  href={item.href}
                  className="crm-nav-link"
                  aria-current={activeId === item.id ? "page" : undefined}
                >
                  <CrmNavIcon id={item.icon} />
                  <span>{item.label}</span>
                </Link>
              ))}
            </div>
          );
        }
        const { item } = section;
        return (
          <Link
            key={item.id}
            href={item.href}
            className="crm-nav-link"
            aria-current={activeId === item.id ? "page" : undefined}
          >
            <CrmNavIcon id={item.icon} />
            <span>{item.label}</span>
          </Link>
        );
      })}

      <div className="mt-auto flex items-center gap-3 border-t border-[var(--crm-line)] p-3">
        <span
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--crm-soft)] text-sm font-bold text-[var(--crm-ink)]"
          aria-hidden
        >
          {initials(profile.displayName || profile.username)}
        </span>
        <div className="crm-sidebar-footer-text min-w-0 text-sm leading-5">
          <div className="truncate font-semibold">{profile.displayName || profile.username}</div>
          <div className="crm-muted truncate">{crmRoleLabel(role)}</div>
          <Link
            href="/admin/crm/me/availability"
            className="mt-0.5 block text-[13px] font-semibold text-[var(--crm-success)] no-underline hover:underline"
          >
            ● Available · change
          </Link>
        </div>
      </div>
    </nav>
  );
}