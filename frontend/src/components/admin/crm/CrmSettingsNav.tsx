"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const SECTIONS: { title: string; items: { href: string; label: string }[] }[] = [
  {
    title: "Team",
    items: [
      { href: "/admin/crm/settings/users", label: "Users, roles & teams" },
      { href: "/admin/crm/settings/availability", label: "Availability & leave (AU6)" },
      { href: "/admin/users", label: "Legacy user editor" },
    ],
  },
  {
    title: "Leads",
    items: [
      { href: "/admin/crm/settings/scoring", label: "Scoring & stage rules" },
      { href: "/admin/crm/settings/assignment", label: "Assignment rules" },
      { href: "/admin/crm/settings/pipeline", label: "Pipeline & dispositions" },
    ],
  },
  {
    title: "Operations",
    items: [
      { href: "/admin/crm/settings/sla", label: "SLA & escalations" },
      { href: "/admin/crm/settings/hours", label: "Hours & holidays (AU8)" },
      { href: "/admin/crm/settings/policies", label: "Policies (AU9)" },
    ],
  },
  {
    title: "Automation",
    items: [
      { href: "/admin/crm/settings/automations", label: "Automations (AU1)" },
      { href: "/admin/crm/settings/automations/p2", label: "P2 · G/H/I series" },
      { href: "/admin/crm/settings/templates", label: "Message templates" },
      { href: "/admin/crm/settings/integrations", label: "Integrations (AU10)" },
    ],
  },
  {
    title: "Recognition",
    items: [
      { href: "/admin/crm/settings/gamification", label: "Goals & recognition (G4)" },
      { href: "/admin/crm/settings/incentives", label: "Incentive plans (G6)" },
    ],
  },
];

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export default function CrmSettingsNav() {
  const pathname = usePathname() ?? "";

  return (
    <nav
      aria-label="Settings"
      className="flex w-full shrink-0 flex-col gap-0.5 border-r border-[var(--crm-line)] pr-4 md:w-[220px]"
    >
      {SECTIONS.map((section) => (
        <div key={section.title} className="mb-3">
          <p className="m-0 px-3 py-2 text-xs font-bold tracking-wide text-[var(--crm-ink-muted)] uppercase">
            {section.title}
          </p>
          {section.items.map((item) => {
            const on = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={on ? "page" : undefined}
                className={`block rounded-xl px-3 py-2 text-sm font-semibold no-underline ${
                  on
                    ? "bg-[var(--crm-soft)] text-[var(--crm-ink)]"
                    : "text-[var(--crm-ink-muted)] hover:bg-[#f8fafc] hover:text-[var(--crm-ink)]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}