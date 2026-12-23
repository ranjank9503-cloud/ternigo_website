export const ADMIN_PERMISSION_KEYS = [
  "overview",
  "crm",
  "destinations",
  "stays",
  "leads",
  "library",
  "itineraries",
  "packages_v1",
  "packages_v2",
  "bookings",
  "users",
] as const;

export type AdminPermission = (typeof ADMIN_PERMISSION_KEYS)[number];

export type CrmRole = "admin" | "team_lead" | "lqe" | "travel_expert";

export type AdminSessionProfile = {
  id: string;
  username: string;
  displayName: string;
  isSuperAdmin: boolean;
  permissions: AdminPermission[];
  crmRole?: CrmRole;
  teamId?: string | null;
  employmentType?: "full_time" | "part_time";
};

export const ADMIN_PERMISSION_LABELS: Record<AdminPermission, string> = {
  overview: "Overview & dashboard",
  crm: "CRM (deals, ops, tasks)",
  destinations: "Destinations",
  stays: "Hotels & resorts",
  leads: "Leads & requests",
  library: "Itinerary library",
  itineraries: "Itineraries",
  packages_v1: "Packages (classic v1)",
  packages_v2: "Packages (builder v2)",
  bookings: "Bookings",
  users: "Admin users & access",
};

export function hasAdminPermission(
  profile: AdminSessionProfile | null | undefined,
  permission: AdminPermission,
): boolean {
  if (!profile) return false;
  if (profile.isSuperAdmin) return true;
  return profile.permissions.includes(permission);
}

export function canAccessAdminPath(
  profile: AdminSessionProfile | null | undefined,
  pathname: string,
): boolean {
  if (pathname === "/admin/login") return true;
  if (pathname.startsWith("/admin/bookings")) {
    return hasAdminPermission(profile, "bookings") || hasAdminPermission(profile, "crm");
  }
  const required = permissionForAdminPathname(pathname);
  if (!required) return true;
  return hasAdminPermission(profile, required);
}

export function permissionForAdminPathname(pathname: string): AdminPermission | null {
  if (pathname === "/admin/login") return null;
  if (pathname === "/admin" || pathname === "/admin/") return "overview";
  if (pathname.startsWith("/admin/users")) return "users";
  if (pathname.startsWith("/admin/crm")) return "crm";
  if (pathname.startsWith("/admin/leads")) return "leads";
  if (pathname.startsWith("/admin/bookings")) return "bookings";
  if (pathname.startsWith("/admin/faq") || pathname.startsWith("/admin/seo")) return "destinations";
  if (pathname.startsWith("/admin/destinations")) return "destinations";
  if (pathname.startsWith("/admin/stays")) return "stays";
  if (pathname.startsWith("/admin/library")) return "library";
  if (pathname.startsWith("/admin/itineraries")) return "itineraries";
  if (pathname.startsWith("/admin/packages/v2")) return "packages_v2";
  if (pathname.startsWith("/admin/packages")) return "packages_v1";
  return "overview";
}

export function firstAllowedAdminPath(profile: AdminSessionProfile): string {
  const order: { href: string; permission: AdminPermission }[] = [
    { href: "/admin", permission: "overview" },
    { href: "/admin/crm/requests", permission: "crm" },
    { href: "/admin/destinations", permission: "destinations" },
    { href: "/admin/faq", permission: "destinations" },
    { href: "/admin/seo", permission: "destinations" },
    { href: "/admin/stays", permission: "stays" },
    { href: "/admin/leads", permission: "leads" },
    { href: "/admin/library", permission: "library" },
    { href: "/admin/itineraries", permission: "itineraries" },
    { href: "/admin/packages/v2", permission: "packages_v2" },
    { href: "/admin/packages", permission: "packages_v1" },
    { href: "/admin/users", permission: "users" },
  ];
  for (const item of order) {
    if (hasAdminPermission(profile, item.permission)) return item.href;
  }
  return "/admin/login";
}
