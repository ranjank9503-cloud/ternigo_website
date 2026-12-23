"use client";

import Link from "next/link";
import { crmActiveNavId, crmNavSectionsForRole } from "@/lib/crm/crmNavConfig";
import type { CrmRole } from "@/lib/crm/crmRole";
import CrmNavIcon from "@/components/admin/crm/CrmNavIcon";

/** Compact nav for viewports under 1024px (staff minimum is 1024; this is a fallback). */
export default function CrmMobileNav({ role, pathname }: { role: CrmRole; pathname: string }) {
  const activeId = crmActiveNavId(pathname, role);
  const sections = crmNavSectionsForRole(role);
  const items = sections.flatMap((s) => (s.type === "item" ? [s.item] : s.items)).slice(0, 5);

  return (
    <nav
      aria-label="CRM mobile"
      className="flex gap-1 overflow-x-auto border-b border-[var(--crm-line)] bg-[var(--crm-raised)] px-2 py-2 lg:hidden"
    >
      {items.map((item) => (
        <Link
          key={item.id}
          href={item.href}
          className={`flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold ${
            activeId === item.id
              ? "bg-[var(--crm-soft)] text-[var(--crm-ink)]"
              : "text-[var(--crm-ink-muted)]"
          }`}
          aria-current={activeId === item.id ? "page" : undefined}
        >
          <CrmNavIcon id={item.icon} />
          {item.label}
        </Link>
      ))}
    </nav>
  );
}