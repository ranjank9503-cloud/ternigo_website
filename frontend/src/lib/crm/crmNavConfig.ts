import type { CrmRole } from "./crmRole";

export type CrmNavIconId =
  | "my-day"
  | "dashboard"
  | "leads"
  | "quotes"
  | "bookings"
  | "departures"
  | "tasks"
  | "partners"
  | "reports"
  | "approvals"
  | "admin-settings"
  | "performance"
  | "availability"
  | "qualification";

export type CrmNavItem = {
  id: string;
  label: string;
  href: string;
  icon: CrmNavIconId;
  /** Match pathname prefixes for aria-current (PRD parent highlighting). */
  matchPrefixes: string[];
};

export type CrmNavSection = {
  type: "item";
  item: CrmNavItem;
} | {
  type: "me";
  items: CrmNavItem[];
};

const TE_MAIN: CrmNavItem[] = [
  {
    id: "my-day",
    label: "My Day",
    href: "/admin/crm/my-day",
    icon: "my-day",
    matchPrefixes: ["/admin/crm/my-day"],
  },
  {
    id: "dashboard",
    label: "Dashboard",
    href: "/admin/crm/dashboard",
    icon: "dashboard",
    matchPrefixes: ["/admin/crm/dashboard"],
  },
  {
    id: "leads",
    label: "My leads",
    href: "/admin/crm/leads",
    icon: "leads",
    matchPrefixes: [
      "/admin/crm/leads",
      "/admin/crm/requests",
      "/admin/crm/customers",
    ],
  },
  {
    id: "quotes",
    label: "Quotes",
    href: "/admin/crm/quotes",
    icon: "quotes",
    matchPrefixes: ["/admin/crm/quotes"],
  },
  {
    id: "bookings",
    label: "Bookings",
    href: "/admin/crm/bookings",
    icon: "bookings",
    matchPrefixes: ["/admin/crm/bookings", "/admin/crm/operations"],
  },
  {
    id: "departures",
    label: "Departures",
    href: "/admin/crm/departures",
    icon: "departures",
    matchPrefixes: ["/admin/crm/departures"],
  },
  {
    id: "tasks",
    label: "Tasks",
    href: "/admin/crm/tasks",
    icon: "tasks",
    matchPrefixes: ["/admin/crm/tasks"],
  },
  {
    id: "partners",
    label: "Travel Partners",
    href: "/admin/crm/partners",
    icon: "partners",
    matchPrefixes: ["/admin/crm/partners"],
  },
];

const ME_TE: CrmNavItem[] = [
  {
    id: "performance",
    label: "My performance",
    href: "/admin/crm/me/performance",
    icon: "performance",
    matchPrefixes: ["/admin/crm/me/performance"],
  },
  {
    id: "availability",
    label: "My availability",
    href: "/admin/crm/me/availability",
    icon: "availability",
    matchPrefixes: ["/admin/crm/me/availability"],
  },
];

const ADMIN_MAIN: CrmNavItem[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    href: "/admin/crm/dashboard",
    icon: "dashboard",
    matchPrefixes: ["/admin/crm/dashboard", "/admin/crm/at-risk"],
  },
  {
    id: "leads",
    label: "All leads",
    href: "/admin/crm/leads",
    icon: "leads",
    matchPrefixes: [
      "/admin/crm/leads",
      "/admin/crm/requests",
      "/admin/crm/customers",
    ],
  },
  {
    id: "quotes",
    label: "Quotes",
    href: "/admin/crm/quotes",
    icon: "quotes",
    matchPrefixes: ["/admin/crm/quotes"],
  },
  {
    id: "bookings",
    label: "Bookings",
    href: "/admin/crm/bookings",
    icon: "bookings",
    matchPrefixes: ["/admin/crm/bookings", "/admin/crm/operations"],
  },
  {
    id: "departures",
    label: "Departures",
    href: "/admin/crm/departures",
    icon: "departures",
    matchPrefixes: ["/admin/crm/departures"],
  },
  {
    id: "tasks",
    label: "Tasks",
    href: "/admin/crm/tasks",
    icon: "tasks",
    matchPrefixes: ["/admin/crm/tasks", "/admin/crm/ops-tasks"],
  },
  {
    id: "partners",
    label: "Travel Partners",
    href: "/admin/crm/partners",
    icon: "partners",
    matchPrefixes: ["/admin/crm/partners"],
  },
  {
    id: "reports",
    label: "Reports",
    href: "/admin/crm/reports",
    icon: "reports",
    matchPrefixes: ["/admin/crm/reports"],
  },
  {
    id: "admin-settings",
    label: "Admin settings",
    href: "/admin/crm/settings/users",
    icon: "admin-settings",
    matchPrefixes: ["/admin/users", "/admin/crm/settings"],
  },
];

const TEAM_LEAD_MAIN: CrmNavItem[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    href: "/admin/crm/dashboard",
    icon: "dashboard",
    matchPrefixes: ["/admin/crm/dashboard", "/admin/crm/at-risk"],
  },
  {
    id: "approvals",
    label: "Approvals",
    href: "/admin/crm/approvals",
    icon: "approvals",
    matchPrefixes: ["/admin/crm/approvals"],
  },
  {
    id: "leads",
    label: "Team leads",
    href: "/admin/crm/leads/board",
    icon: "leads",
    matchPrefixes: ["/admin/crm/leads", "/admin/crm/requests"],
  },
  {
    id: "bookings",
    label: "Bookings",
    href: "/admin/crm/bookings",
    icon: "bookings",
    matchPrefixes: ["/admin/crm/bookings", "/admin/crm/operations"],
  },
  {
    id: "departures",
    label: "Departures",
    href: "/admin/crm/departures",
    icon: "departures",
    matchPrefixes: ["/admin/crm/departures"],
  },
  {
    id: "tasks",
    label: "Team tasks",
    href: "/admin/crm/tasks",
    icon: "tasks",
    matchPrefixes: ["/admin/crm/tasks", "/admin/crm/ops-tasks"],
  },
  {
    id: "reports",
    label: "Reports",
    href: "/admin/crm/reports",
    icon: "reports",
    matchPrefixes: ["/admin/crm/reports"],
  },
];

const LQE_MAIN: CrmNavItem[] = [
  {
    id: "my-day",
    label: "Qualification queue",
    href: "/admin/crm/my-day",
    icon: "qualification",
    matchPrefixes: ["/admin/crm/my-day"],
  },
  {
    id: "dashboard",
    label: "Dashboard",
    href: "/admin/crm/dashboard",
    icon: "dashboard",
    matchPrefixes: ["/admin/crm/dashboard"],
  },
  {
    id: "leads",
    label: "All pre-qualified",
    href: "/admin/crm/leads",
    icon: "leads",
    matchPrefixes: ["/admin/crm/leads"],
  },
  {
    id: "tasks",
    label: "My tasks",
    href: "/admin/crm/tasks",
    icon: "tasks",
    matchPrefixes: ["/admin/crm/tasks"],
  },
];

const ME_LQE: CrmNavItem[] = [
  {
    id: "performance",
    label: "My performance",
    href: "/admin/crm/me/performance",
    icon: "performance",
    matchPrefixes: ["/admin/crm/me/performance"],
  },
  {
    id: "availability",
    label: "My availability",
    href: "/admin/crm/me/availability",
    icon: "availability",
    matchPrefixes: ["/admin/crm/me/availability"],
  },
];

function asNavItem(item: CrmNavItem): CrmNavSection {
  return { type: "item", item };
}

export function crmNavSectionsForRole(role: CrmRole): CrmNavSection[] {
  if (role === "admin") {
    return ADMIN_MAIN.map(asNavItem);
  }
  if (role === "team_lead") {
    return TEAM_LEAD_MAIN.map(asNavItem);
  }
  if (role === "lqe") {
    return [...LQE_MAIN.map(asNavItem), { type: "me", items: ME_LQE }];
  }
  return [...TE_MAIN.map(asNavItem), { type: "me", items: ME_TE }];
}

export function crmSearchPlaceholder(role: CrmRole): string {
  if (role === "lqe") return "Search pre-qualified leads, phone or name";
  if (role === "team_lead") return "Search team travellers, phone, Journey ID";
  if (role === "admin") return "Search travellers, phone, Journey or quote ID";
  return "Search travellers, phone, Journey or quote ID";
}

/** PRD §2 — Journey-* → Bookings; Quote-* → Quotes; profile/new lead → leads */
export function crmActiveNavId(pathname: string, role: CrmRole): string | null {
  const sections = crmNavSectionsForRole(role);
  const items: CrmNavItem[] = [];
  for (const s of sections) {
    if (s.type === "item") items.push(s.item);
    else items.push(...s.items);
  }

  let best: { id: string; len: number } | null = null;
  for (const item of items) {
    for (const prefix of item.matchPrefixes) {
      if (pathname === prefix || pathname.startsWith(`${prefix}/`)) {
        const len = prefix.length;
        if (!best || len > best.len) best = { id: item.id, len };
      }
    }
  }
  return best?.id ?? null;
}