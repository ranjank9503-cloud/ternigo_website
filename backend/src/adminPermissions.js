/** Permission keys mirrored on the admin frontend (`lib/adminPermissions.ts`). */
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
];

const KEY_SET = new Set(ADMIN_PERMISSION_KEYS);

export function normalizePermissions(input) {
  if (!Array.isArray(input)) return [];
  const out = [];
  for (const raw of input) {
    const key = String(raw ?? "").trim();
    if (KEY_SET.has(key) && !out.includes(key)) out.push(key);
  }
  return out;
}

export function allAdminPermissions() {
  return [...ADMIN_PERMISSION_KEYS];
}

export function allAdminPermissionsExceptUsers() {
  return ADMIN_PERMISSION_KEYS.filter((key) => key !== "users");
}

export function hasAdminPermission(adminUser, permission) {
  if (!adminUser) return false;
  if (adminUser.isSuperAdmin) return true;
  const key = String(permission ?? "").trim();
  if (!KEY_SET.has(key)) return false;
  return Array.isArray(adminUser.permissions) && adminUser.permissions.includes(key);
}

/** Map admin API paths (after /api/admin) to a required permission. */
export function permissionForAdminPath(path) {
  const p = String(path ?? "").split("?")[0];
  if (p === "/me") return null;
  if (p.startsWith("/media/")) return null;
  if (p === "/summary") return "overview";
  if (p.startsWith("/users")) return "users";
  if (p.startsWith("/traveler-wallets")) return "users";
  if (p.startsWith("/crm/")) return "crm";
  if (p.startsWith("/inquiries")) return "leads";
  if (p.startsWith("/bookings")) return "bookings";
  if (
    p.startsWith("/catalog") ||
    p.startsWith("/destinations") ||
    p.startsWith("/destination-profiles")
  ) {
    return "destinations";
  }
  if (p.startsWith("/property-profiles") || p.startsWith("/stays")) return "stays";
  if (p.startsWith("/faq") || p.startsWith("/page-seo")) return "destinations";
  if (p.startsWith("/itinerary-library")) return "library";
  if (p.startsWith("/itineraries")) return "itineraries";
  if (p.startsWith("/packages/v2")) return "packages_v2";
  if (p.startsWith("/packages")) return "packages_v1";
  return "overview";
}

export const ADMIN_ROLE_PRESETS = {
  super_admin: {
    label: "Super admin",
    isSuperAdmin: true,
    permissions: allAdminPermissions(),
  },
  content_editor: {
    label: "Content editor",
    isSuperAdmin: false,
    permissions: [
      "overview",
      "destinations",
      "stays",
      "library",
      "itineraries",
      "packages_v1",
      "packages_v2",
    ],
  },
  crm_agent: {
    label: "CRM access",
    isSuperAdmin: false,
    permissions: allAdminPermissionsExceptUsers(),
  },
  read_only: {
    label: "Read-only overview",
    isSuperAdmin: false,
    permissions: ["overview"],
  },
};
