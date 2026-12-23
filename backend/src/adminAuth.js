import { createHmac, timingSafeEqual } from "node:crypto";
import {
  allAdminPermissions,
  hasAdminPermission,
  normalizePermissions,
  permissionForAdminPath,
} from "./adminPermissions.js";
import { countAdminUsers, getAdminUserById, getAdminUserByUsername } from "./adminUsers.js";
import { getCrmProfileForAdminUser } from "./crm/crmPermissions.js";
import { verifyPassword } from "./travelerAuth.js";

const SESSION_MS = 7 * 24 * 60 * 60 * 1000;

function safeEqual(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export function getAdminUsername() {
  return process.env.ADMIN_USERNAME?.trim() || null;
}

export function getAdminPassword() {
  return process.env.ADMIN_PASSWORD ?? null;
}

function getSigningKey() {
  return (
    process.env.ADMIN_TOKEN_SECRET?.trim() ||
    process.env.ADMIN_SECRET?.trim() ||
    process.env.ADMIN_PASSWORD ||
    ""
  );
}

export async function isAdminConfigured() {
  const key = getSigningKey();
  if (!key) return false;
  const envReady = Boolean(getAdminUsername() && getAdminPassword());
  if (envReady) return true;
  const count = await countAdminUsers();
  return count > 0;
}

export function verifyEnvAdminCredentials(username, password) {
  const expectedUser = getAdminUsername();
  const expectedPass = getAdminPassword();
  if (!expectedUser || expectedPass === null || expectedPass === undefined) {
    return false;
  }
  return safeEqual(username, expectedUser) && safeEqual(password, expectedPass);
}

function envAdminSessionUser() {
  const username = getAdminUsername();
  if (!username) return null;
  return {
    kind: "env",
    id: `env:${username}`,
    username,
    displayName: username,
    isSuperAdmin: true,
    permissions: allAdminPermissions(),
  };
}

export function createAdminSessionToken(adminUser) {
  const exp = Date.now() + SESSION_MS;
  const subject =
    adminUser.kind === "db"
      ? `db:${adminUser.id}`
      : `env:${adminUser.username}`;
  const payload = `${subject}:${exp}`;
  const sig = createHmac("sha256", getSigningKey()).update(payload).digest("hex");
  return Buffer.from(`${payload}:${sig}`).toString("base64url");
}

async function resolveAdminFromTokenPayload(payload) {
  const envMatch = /^env:([^:]+):(\d+)$/.exec(payload);
  if (envMatch) {
    const username = envMatch[1];
    const exp = Number(envMatch[2]);
    if (!Number.isFinite(exp) || Date.now() > exp) return null;
    const expectedUser = getAdminUsername();
    if (!expectedUser || !safeEqual(username, expectedUser)) return null;
    return envAdminSessionUser();
  }

  const dbMatch = /^db:([^:]+):(\d+)$/.exec(payload);
  if (dbMatch) {
    const id = dbMatch[1];
    const exp = Number(dbMatch[2]);
    if (!Number.isFinite(exp) || Date.now() > exp) return null;
    const record = await getAdminUserById(id);
    if (!record || !record.isActive) return null;
    return {
      kind: "db",
      id: record.id,
      username: record.username,
      displayName: record.displayName || record.username,
      isSuperAdmin: record.isSuperAdmin,
      permissions: record.permissions,
    };
  }

  // Legacy token: username:exp (env admin only)
  const lastColon = payload.lastIndexOf(":");
  if (lastColon === -1) return null;
  const username = payload.slice(0, lastColon);
  const exp = Number(payload.slice(lastColon + 1));
  if (!username || !Number.isFinite(exp) || Date.now() > exp) return null;
  const expectedUser = getAdminUsername();
  if (!expectedUser || !safeEqual(username, expectedUser)) return null;
  return envAdminSessionUser();
}

async function verifyAdminSessionToken(token) {
  try {
    const decoded = Buffer.from(token, "base64url").toString("utf8");
    const lastColon = decoded.lastIndexOf(":");
    if (lastColon === -1) return null;

    const payload = decoded.slice(0, lastColon);
    const sig = decoded.slice(lastColon + 1);
    const expectedSig = createHmac("sha256", getSigningKey()).update(payload).digest("hex");
    if (!safeEqual(sig, expectedSig)) return null;

    return await resolveAdminFromTokenPayload(payload);
  } catch {
    return null;
  }
}

export async function resolveAdminUserFromRequest(req) {
  const header = req.headers.authorization ?? "";
  const match = /^Bearer\s+(.+)$/i.exec(header);
  const token = match?.[1]?.trim();
  if (!token) return null;
  return verifyAdminSessionToken(token);
}

function canAccessAdminApiPath(adminUser, path) {
  const p = String(path ?? "").split("?")[0];
  if (p.startsWith("/bookings")) {
    return (
      hasAdminPermission(adminUser, "bookings") || hasAdminPermission(adminUser, "crm")
    );
  }
  const required = permissionForAdminPath(p);
  if (!required) return true;
  return hasAdminPermission(adminUser, required);
}

export function enforceAdminRoutePermission(req, res, next) {
  if (!canAccessAdminApiPath(req.adminUser, req.path)) {
    res.status(403).json({ error: "You do not have access to this area." });
    return;
  }
  next();
}

export async function requireAdmin(req, res, next) {
  if (req.method === "OPTIONS") {
    next();
    return;
  }

  if (!(await isAdminConfigured())) {
    res.status(503).json({
      error:
        "Admin API is not configured. Set ADMIN_TOKEN_SECRET (or env admin credentials) and create admin users.",
    });
    return;
  }

  const adminUser = await resolveAdminUserFromRequest(req);
  if (!adminUser) {
    res.status(401).json({ error: "Unauthorized." });
    return;
  }

  req.adminUser = adminUser;
  enforceAdminRoutePermission(req, res, next);
}

export async function loginAdmin(body) {
  if (!(await isAdminConfigured())) {
    return { error: "Admin login is not configured.", status: 503 };
  }

  const username = String(body?.username ?? "").trim();
  const password = String(body?.password ?? "");

  if (verifyEnvAdminCredentials(username, password)) {
    const adminUser = envAdminSessionUser();
    return {
      token: createAdminSessionToken(adminUser),
      admin: publicAdminSession(adminUser),
      status: 200,
    };
  }

  const record = await getAdminUserByUsername(username);
  if (record && verifyPassword(password, record.password_hash ?? record.passwordHash)) {
    const adminUser = {
      kind: "db",
      id: record.id,
      username: record.username,
      displayName: record.display_name ?? record.displayName ?? record.username,
      isSuperAdmin: Boolean(record.is_super_admin ?? record.isSuperAdmin),
      permissions: record.permissions ?? [],
    };
    if (!adminUser.isSuperAdmin) {
      adminUser.permissions = normalizePermissions(record.permissions);
    } else {
      adminUser.permissions = allAdminPermissions();
    }
    return {
      token: createAdminSessionToken(adminUser),
      admin: publicAdminSession(adminUser),
      status: 200,
    };
  }

  return { error: "Invalid username or password.", status: 401 };
}

function publicAdminSession(adminUser) {
  return {
    id: adminUser.id,
    username: adminUser.username,
    displayName: adminUser.displayName || adminUser.username,
    isSuperAdmin: adminUser.isSuperAdmin,
    permissions: adminUser.isSuperAdmin ? allAdminPermissions() : adminUser.permissions,
  };
}

export async function getAdminMe(req) {
  const adminUser = req.adminUser ?? (await resolveAdminUserFromRequest(req));
  if (!adminUser) return null;
  const base = publicAdminSession(adminUser);
  const crm = await getCrmProfileForAdminUser(adminUser);
  return {
    ...base,
    crmRole: crm?.crmRole ?? "travel_expert",
    teamId: crm?.teamId ?? null,
    employmentType: crm?.employmentType ?? "full_time",
  };
}

export { hasAdminPermission };
