import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  ADMIN_ROLE_PRESETS,
  allAdminPermissions,
  normalizePermissions,
} from "./adminPermissions.js";
import { defaultCrmRoleForAdminCreate } from "./crm/crmPermissions.js";
import { writeCrmAudit } from "./crm/crmAudit.js";
import { getPool } from "./db.js";
import { hashPassword } from "./travelerAuth.js";

const dataDir = join(dirname(fileURLToPath(import.meta.url)), "..", "data");
const dataFile = join(dataDir, "admin-users.json");

function loadFileUsers() {
  if (!existsSync(dataFile)) return [];
  try {
    return JSON.parse(readFileSync(dataFile, "utf8"));
  } catch {
    return [];
  }
}

function saveFileUsers(users) {
  mkdirSync(dataDir, { recursive: true });
  writeFileSync(dataFile, JSON.stringify(users, null, 2));
}

function mapRow(row) {
  const perms = Array.isArray(row.permissions)
    ? row.permissions
    : typeof row.permissions === "string"
      ? JSON.parse(row.permissions)
      : [];
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name ?? row.displayName ?? "",
    isSuperAdmin: Boolean(row.is_super_admin ?? row.isSuperAdmin),
    isActive: Boolean(row.is_active ?? row.isActive ?? true),
    permissions: normalizePermissions(perms),
    createdAt:
      row.created_at instanceof Date
        ? row.created_at.toISOString()
        : String(row.created_at ?? ""),
    updatedAt:
      row.updated_at instanceof Date
        ? row.updated_at.toISOString()
        : String(row.updated_at ?? ""),
    crmRole: String(row.crm_role ?? "travel_expert"),
    teamId: row.team_id ? String(row.team_id) : null,
    employmentType: String(row.employment_type ?? "full_time"),
  };
}

export function toPublicAdminUser(record) {
  if (!record) return null;
  const { passwordHash: _p, password_hash: _h, ...rest } = record;
  return mapRow(rest);
}

export async function countAdminUsers() {
  const pool = getPool();
  if (!pool) {
    return loadFileUsers().filter((u) => u.isActive !== false).length;
  }
  const result = await pool.query(
    `SELECT COUNT(*)::int AS n FROM admin_users WHERE is_active = true`,
  );
  return Number(result.rows[0]?.n ?? 0);
}

export async function getAdminUserById(id) {
  const pool = getPool();
  if (!pool) {
    const user = loadFileUsers().find((u) => u.id === id);
    return user ? toPublicAdminUser(user) : null;
  }
  const result = await pool.query(
    `SELECT id, username, display_name, is_super_admin, is_active, permissions, created_at, updated_at,
            crm_role, team_id, employment_type
     FROM admin_users WHERE id = $1`,
    [id],
  );
  return result.rows[0] ? mapRow(result.rows[0]) : null;
}

export async function getAdminUserByUsername(username) {
  const normalized = String(username ?? "").trim();
  if (!normalized) return null;

  const pool = getPool();
  if (!pool) {
    const user = loadFileUsers().find(
      (u) => u.username === normalized && u.isActive !== false,
    );
    return user ?? null;
  }

  const result = await pool.query(
    `SELECT id, username, display_name, password_hash, is_super_admin, is_active, permissions, created_at, updated_at
     FROM admin_users WHERE LOWER(username) = LOWER($1) AND is_active = true`,
    [normalized],
  );
  return result.rows[0] ?? null;
}

export async function listAdminUsers() {
  const pool = getPool();
  if (!pool) {
    return loadFileUsers().map((u) => toPublicAdminUser(u));
  }
  const result = await pool.query(
    `SELECT id, username, display_name, is_super_admin, is_active, permissions, created_at, updated_at,
            crm_role, team_id, employment_type
     FROM admin_users
     ORDER BY username ASC`,
  );
  return result.rows.map(mapRow);
}

function validateUsername(username) {
  const value = String(username ?? "").trim();
  if (value.length < 3 || value.length > 64) {
    return { error: "Username must be 3–64 characters.", status: 400 };
  }
  if (!/^[a-zA-Z0-9._-]+$/.test(value)) {
    return {
      error: "Username may only contain letters, numbers, dots, underscores, and hyphens.",
      status: 400,
    };
  }
  return { value };
}

function validatePassword(password) {
  const value = String(password ?? "");
  if (value.length < 8) {
    return { error: "Password must be at least 8 characters.", status: 400 };
  }
  return { value };
}

export function resolveRolePreset(roleKey) {
  const key = String(roleKey ?? "").trim();
  if (!key) return null;
  return ADMIN_ROLE_PRESETS[key] ?? null;
}

export async function createAdminUser(
  {
    username,
    password,
    displayName,
    permissions,
    isSuperAdmin,
    rolePreset,
    crmRole,
    teamId,
    employmentType,
    workEmail,
    sendInviteEmail,
  },
  actor = null,
) {
  const usernameCheck = validateUsername(username);
  if (usernameCheck.error) return usernameCheck;

  const passwordCheck = validatePassword(password);
  if (passwordCheck.error) return passwordCheck;

  let perms = normalizePermissions(permissions);
  let superAdmin = Boolean(isSuperAdmin);
  const preset = resolveRolePreset(rolePreset);
  if (preset) {
    perms = preset.permissions;
    superAdmin = preset.isSuperAdmin;
  }
  if (superAdmin) {
    perms = allAdminPermissions();
  }
  if (superAdmin && actor && !actor.isSuperAdmin) {
    return { error: "Only a super admin can create another super admin.", status: 403 };
  }

  const passwordHash = hashPassword(passwordCheck.value);
  const now = new Date().toISOString();
  const pool = getPool();

  if (!pool) {
    const all = loadFileUsers();
    if (all.some((u) => u.username.toLowerCase() === usernameCheck.value.toLowerCase())) {
      return { error: "That username is already taken.", status: 409 };
    }
    const user = {
      id: randomUUID(),
      username: usernameCheck.value,
      displayName: String(displayName ?? "").trim(),
      passwordHash,
      isSuperAdmin: superAdmin,
      isActive: true,
      permissions: perms,
      createdAt: now,
      updatedAt: now,
    };
    all.push(user);
    saveFileUsers(all);
    const publicUser = toPublicAdminUser(user);
    let invite = null;
    if (sendInviteEmail && workEmail) {
      const { sendAdminInviteEmail } = await import("../adminInviteEmail.js");
      invite = await sendAdminInviteEmail({
        to: workEmail,
        displayName: publicUser.displayName || publicUser.username,
        username: publicUser.username,
        password: passwordCheck.value,
        invitedBy: actor?.displayName || actor?.username || "",
      });
    }
    return { user: publicUser, status: 201, invite };
  }

  const conflict = await pool.query(`SELECT id FROM admin_users WHERE LOWER(username) = LOWER($1)`, [
    usernameCheck.value,
  ]);
  if (conflict.rows.length > 0) {
    return { error: "That username is already taken.", status: 409 };
  }

  const resolvedCrmRole = defaultCrmRoleForAdminCreate({
    isSuperAdmin: superAdmin,
    rolePreset,
    crmRole,
  });
  const resolvedTeamId =
    teamId != null && String(teamId).trim()
      ? String(teamId).trim()
      : "00000000-0000-4000-8000-000000000001";
  const resolvedEmployment =
    employmentType === "part_time" ? "part_time" : "full_time";

  const id = randomUUID();
  const inserted = await pool.query(
    `INSERT INTO admin_users (
       id, username, display_name, password_hash, is_super_admin, is_active, permissions,
       crm_role, team_id, employment_type
     ) VALUES ($1, $2, $3, $4, $5, true, $6::jsonb, $7, $8::uuid, $9)
     RETURNING id, username, display_name, is_super_admin, is_active, permissions, created_at, updated_at,
               crm_role, team_id, employment_type`,
    [
      id,
      usernameCheck.value,
      String(displayName ?? "").trim(),
      passwordHash,
      superAdmin,
      JSON.stringify(perms),
      resolvedCrmRole,
      resolvedTeamId,
      resolvedEmployment,
    ],
  );
  const user = mapRow(inserted.rows[0]);
  await writeCrmAudit({
    actorId: actor?.username ?? "",
    action: "create",
    entityType: "admin_user",
    entityId: user.id,
    after: user,
  });

  let invite = null;
  if (sendInviteEmail && workEmail) {
    const { sendAdminInviteEmail } = await import("../adminInviteEmail.js");
    invite = await sendAdminInviteEmail({
      to: workEmail,
      displayName: user.displayName || user.username,
      username: user.username,
      password: passwordCheck.value,
      invitedBy: actor?.displayName || actor?.username || "",
    });
  }

  return { user, status: 201, invite };
}

export async function updateAdminUser(id, body, actor = null) {
  const existing = await getAdminUserRecordWithHash(id);
  if (!existing) {
    return { error: "Admin user not found.", status: 404 };
  }

  const updates = {};
  if (body.displayName !== undefined) {
    updates.displayName = String(body.displayName ?? "").trim();
  }
  if (body.isActive !== undefined) {
    updates.isActive = Boolean(body.isActive);
  }
  if (body.password !== undefined && String(body.password).length > 0) {
    const passwordCheck = validatePassword(body.password);
    if (passwordCheck.error) return passwordCheck;
    updates.passwordHash = hashPassword(passwordCheck.value);
  }

  let perms = existing.permissions;
  let superAdmin = existing.isSuperAdmin;
  if (body.rolePreset) {
    const preset = resolveRolePreset(body.rolePreset);
    if (!preset) return { error: "Unknown role preset.", status: 400 };
    perms = preset.permissions;
    superAdmin = preset.isSuperAdmin;
  } else {
    if (body.isSuperAdmin !== undefined) {
      superAdmin = Boolean(body.isSuperAdmin);
    }
    if (body.permissions !== undefined) {
      perms = normalizePermissions(body.permissions);
    }
  }
  if (superAdmin) {
    perms = allAdminPermissions();
  }
  if (superAdmin && actor && !actor.isSuperAdmin) {
    return { error: "Only a super admin can grant super admin access.", status: 403 };
  }
  updates.permissions = perms;
  updates.isSuperAdmin = superAdmin;

  if (body.crmRole !== undefined) {
    const role = String(body.crmRole ?? "").trim();
    if (!["admin", "team_lead", "lqe", "travel_expert"].includes(role)) {
      return { error: "Invalid CRM role.", status: 400 };
    }
    updates.crmRole = role;
  } else if (updates.isSuperAdmin) {
    updates.crmRole = "admin";
  }
  if (body.teamId !== undefined) {
    updates.teamId =
      body.teamId == null || body.teamId === "" ? null : String(body.teamId).trim();
  }
  if (body.employmentType !== undefined) {
    updates.employmentType =
      body.employmentType === "part_time" ? "part_time" : "full_time";
  }

  const pool = getPool();
  if (!pool) {
    const all = loadFileUsers();
    const index = all.findIndex((u) => u.id === id);
    if (index < 0) return { error: "Admin user not found.", status: 404 };
    all[index] = {
      ...all[index],
      displayName: updates.displayName ?? all[index].displayName,
      isActive: updates.isActive ?? all[index].isActive,
      passwordHash: updates.passwordHash ?? all[index].passwordHash,
      isSuperAdmin: updates.isSuperAdmin,
      permissions: updates.permissions,
      updatedAt: new Date().toISOString(),
    };
    saveFileUsers(all);
    return { user: toPublicAdminUser(all[index]), status: 200 };
  }

  const beforePublic = await getAdminUserById(id);

  const params = [
    id,
    updates.displayName ?? null,
    updates.isActive ?? null,
    updates.passwordHash ?? null,
    updates.isSuperAdmin,
    JSON.stringify(updates.permissions),
    updates.crmRole ?? null,
    updates.employmentType ?? null,
  ];
  let teamSet = "";
  if (updates.teamId !== undefined) {
    params.push(updates.teamId);
    teamSet = `, team_id = $${params.length}::uuid`;
  }

  const result = await pool.query(
    `UPDATE admin_users SET
       display_name = COALESCE($2, display_name),
       is_active = COALESCE($3, is_active),
       password_hash = COALESCE($4, password_hash),
       is_super_admin = $5,
       permissions = $6::jsonb,
       crm_role = COALESCE($7, crm_role)${teamSet},
       employment_type = COALESCE($8, employment_type),
       updated_at = NOW()
     WHERE id = $1
     RETURNING id, username, display_name, is_super_admin, is_active, permissions, created_at, updated_at,
               crm_role, team_id, employment_type`,
    params,
  );
  const user = mapRow(result.rows[0]);
  await writeCrmAudit({
    actorId: actor?.username ?? "",
    action: "update",
    entityType: "admin_user",
    entityId: id,
    before: beforePublic,
    after: user,
  });
  return { user, status: 200 };
}

async function getAdminUserRecordWithHash(id) {
  const pool = getPool();
  if (!pool) {
    const user = loadFileUsers().find((u) => u.id === id);
    if (!user) return null;
    return {
      ...user,
      permissions: normalizePermissions(user.permissions),
      isSuperAdmin: Boolean(user.isSuperAdmin),
    };
  }
  const result = await pool.query(
    `SELECT id, username, display_name, password_hash, is_super_admin, is_active, permissions
     FROM admin_users WHERE id = $1`,
    [id],
  );
  if (!result.rows[0]) return null;
  const row = result.rows[0];
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    passwordHash: row.password_hash,
    isSuperAdmin: row.is_super_admin,
    isActive: row.is_active,
    permissions: normalizePermissions(row.permissions),
  };
}
