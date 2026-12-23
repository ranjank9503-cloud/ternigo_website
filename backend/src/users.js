import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { hashPassword, verifyPassword } from "./travelerAuth.js";
import { getPool } from "./db.js";
import { ensureReferralCodeForUser, findUserByReferralCode, generateReferralCode } from "./referralCodes.js";

const dataDir = join(dirname(fileURLToPath(import.meta.url)), "..", "data");
const dataFile = join(dataDir, "users.json");

export function normalizePhoneUsername(phone) {
  const digits = String(phone ?? "").replace(/\D/g, "");
  return digits || String(phone ?? "").trim();
}

function loadUsers() {
  if (!existsSync(dataFile)) return [];
  return JSON.parse(readFileSync(dataFile, "utf8"));
}

function saveUsers(users) {
  mkdirSync(dataDir, { recursive: true });
  writeFileSync(dataFile, JSON.stringify(users, null, 2));
}

function mapUserRow(row) {
  const createdAt =
    row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at ?? "");
  const updatedAt =
    row.updated_at instanceof Date ? row.updated_at.toISOString() : String(row.updated_at ?? "");
  const referralCode = row.referral_code ?? row.referralCode ?? "";
  return {
    id: row.id,
    username: row.username,
    fullName: row.full_name ?? row.fullName ?? "",
    email: row.email ?? "",
    phone: row.phone ?? "",
    referralCode: referralCode ? String(referralCode) : "",
    createdAt,
    updatedAt,
  };
}

export function toPublicUser(user) {
  if (!user) return null;
  const { passwordHash: _p, password_hash: _h, ...rest } = user;
  return mapUserRow({
    id: rest.id,
    username: rest.username,
    full_name: rest.fullName ?? rest.full_name,
    email: rest.email,
    phone: rest.phone,
    created_at: rest.createdAt ?? rest.created_at,
    updated_at: rest.updatedAt ?? rest.updated_at,
  });
}

export async function getTravelerPublicProfile(userId) {
  const pool = getPool();
  if (!pool) {
    const user = loadUsers().find((u) => u.id === userId);
    return user ? toPublicUser(user) : null;
  }
  const result = await pool.query(
    `SELECT id, username, full_name, email, phone, referral_code, created_at, updated_at
     FROM users WHERE id = $1`,
    [userId],
  );
  if (!result.rows[0]) return null;
  let row = result.rows[0];
  if (!row.referral_code) {
    const code = await ensureReferralCodeForUser(userId);
    if (code) row = { ...row, referral_code: code };
  }
  return mapUserRow(row);
}

export async function registerTraveler({ fullName, email, phone, password, referralCode }) {
  const username = normalizePhoneUsername(phone);
  const passwordHash = hashPassword(password);
  const pool = getPool();
  const now = new Date().toISOString();
  const referralInput = String(referralCode ?? "").trim();

  if (referralInput && !pool) {
    return {
      error: "Referral codes require a connected database.",
      status: 503,
      fieldErrors: { referralCode: "Referral signup is unavailable right now." },
    };
  }

  let referrerUserId = null;
  if (referralInput) {
    const lookup = await findUserByReferralCode(referralInput);
    if (lookup.error) {
      return {
        error: lookup.error,
        status: lookup.status,
        fieldErrors: { referralCode: lookup.error },
      };
    }
    referrerUserId = lookup.user.id;
  }

  if (!pool) {
    const all = loadUsers();
    const byEmail = all.find((u) => String(u.email ?? "").toLowerCase() === email);
    if (byEmail && byEmail.username !== username) {
      return { error: "An account with this email already exists.", status: 409 };
    }
    const index = all.findIndex((u) => u.username === username);
    if (index >= 0) {
      if (all[index].passwordHash) {
        return { error: "An account with this mobile number already exists. Sign in instead.", status: 409 };
      }
      all[index] = {
        ...all[index],
        fullName,
        email,
        phone: username,
        passwordHash,
        updatedAt: now,
      };
      saveUsers(all);
      return { user: toPublicUser(all[index]), status: 200 };
    }
    const user = {
      id: randomUUID(),
      username,
      fullName,
      email,
      phone: username,
      passwordHash,
      referralCode: generateReferralCode(8),
      createdAt: now,
      updatedAt: now,
    };
    all.push(user);
    saveUsers(all);
    return { user: toPublicUser(user), status: 201 };
  }

  const existingPhone = await pool.query(
    `SELECT id, password_hash FROM users WHERE username = $1`,
    [username],
  );
  if (existingPhone.rows.length > 0) {
    if (referralInput) {
      return {
        error: "Referral codes apply only when creating a new account.",
        status: 400,
        fieldErrors: { referralCode: "This mobile is already registered. Sign in instead." },
      };
    }
    const row = existingPhone.rows[0];
    if (row.password_hash) {
      return {
        error: "An account with this mobile number already exists. Sign in instead.",
        status: 409,
      };
    }
    const emailConflict = await pool.query(
      `SELECT id FROM users WHERE LOWER(email) = LOWER($1) AND id != $2`,
      [email, row.id],
    );
    if (emailConflict.rows.length > 0) {
      return { error: "An account with this email already exists.", status: 409 };
    }
    const updated = await pool.query(
      `UPDATE users SET
         full_name = $2,
         email = $3,
         phone = $4,
         password_hash = $5,
         updated_at = NOW()
       WHERE id = $1
       RETURNING id, username, full_name, email, phone, created_at, updated_at`,
      [row.id, fullName, email, username, passwordHash],
    );
    return { user: mapUserRow(updated.rows[0]), status: 200 };
  }

  const emailConflict = await pool.query(`SELECT id FROM users WHERE LOWER(email) = LOWER($1)`, [
    email,
  ]);
  if (emailConflict.rows.length > 0) {
    return { error: "An account with this email already exists.", status: 409 };
  }

  const id = randomUUID();
  const newReferralCode = generateReferralCode(8);

  if (referrerUserId === id) {
    return {
      error: "You cannot use your own referral code.",
      status: 400,
      fieldErrors: { referralCode: "You cannot use your own referral code." },
    };
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const inserted = await client.query(
      `INSERT INTO users (id, username, full_name, email, phone, password_hash, referral_code, referred_by_user_id, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), NOW())
       RETURNING id, username, full_name, email, phone, referral_code, created_at, updated_at`,
      [
        id,
        username,
        fullName,
        email,
        username,
        passwordHash,
        newReferralCode,
        referrerUserId,
      ],
    );

    if (referrerUserId) {
      const { creditReferrerSignupBonusTx } = await import("./travelerWallet.js");
      await creditReferrerSignupBonusTx(client, {
        referrerUserId,
        newUserId: id,
        newUserFullName: fullName,
      });
    }

    await client.query("COMMIT");
    if (referrerUserId) {
      try {
        const { REFERRAL_SIGNUP_BONUS_INR } = await import("./referralCodes.js");
        const { notifyTravelerReferralBonus } = await import("./travelerNotifications.js");
        await notifyTravelerReferralBonus(referrerUserId, REFERRAL_SIGNUP_BONUS_INR);
      } catch (notifyErr) {
        console.error("referral notification error", notifyErr);
      }
    }
    return { user: mapUserRow(inserted.rows[0]), status: 201 };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

export async function authenticateTraveler({ login, password }) {
  const pool = getPool();
  const isEmail = login.includes("@");
  const username = isEmail ? null : normalizePhoneUsername(login);
  const email = isEmail ? login.toLowerCase() : null;

  if (!pool) {
    const all = loadUsers();
    const user = all.find((u) =>
      isEmail ? String(u.email ?? "").toLowerCase() === email : u.username === username,
    );
    if (!user?.passwordHash || !verifyPassword(password, user.passwordHash)) {
      return { error: "Invalid email/mobile or password.", status: 401 };
    }
    return { user: toPublicUser(user) };
  }

  const result = isEmail
    ? await pool.query(`SELECT * FROM users WHERE LOWER(email) = LOWER($1)`, [email])
    : await pool.query(`SELECT * FROM users WHERE username = $1`, [username]);

  const row = result.rows[0];
  if (!row?.password_hash || !verifyPassword(password, row.password_hash)) {
    return { error: "Invalid email/mobile or password.", status: 401 };
  }
  return { user: mapUserRow(row) };
}

/**
 * Create or update a customer user keyed by phone (username).
 */
export async function upsertUserFromContact(contact) {
  const fullName = String(contact.fullName ?? "").trim();
  const email = String(contact.email ?? "").trim();
  const phone = String(contact.phone ?? "").trim();
  const username = normalizePhoneUsername(phone);

  if (!username) {
    return { error: "Phone number is required for user account.", status: 400 };
  }

  const pool = getPool();
  const now = new Date().toISOString();

  if (!pool) {
    const all = loadUsers();
    const index = all.findIndex((u) => u.username === username);
    if (index >= 0) {
      all[index] = {
        ...all[index],
        fullName,
        email,
        phone,
        referralCode: all[index].referralCode || generateReferralCode(8),
        updatedAt: now,
      };
      saveUsers(all);
      return { user: toPublicUser(all[index]), status: 200 };
    }
    const user = {
      id: randomUUID(),
      username,
      fullName,
      email,
      phone,
      referralCode: generateReferralCode(8),
      createdAt: now,
      updatedAt: now,
    };
    all.push(user);
    saveUsers(all);
    return { user: toPublicUser(user), status: 201 };
  }

  const newReferralCode = generateReferralCode(8);
  const result = await pool.query(
    `INSERT INTO users (id, username, full_name, email, phone, referral_code, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())
     ON CONFLICT (username) DO UPDATE SET
       full_name = EXCLUDED.full_name,
       email = EXCLUDED.email,
       phone = EXCLUDED.phone,
       updated_at = NOW()
     RETURNING id, username, full_name, email, phone, referral_code, created_at, updated_at`,
    [randomUUID(), username, fullName, email, phone, newReferralCode],
  );

  const mapped = mapUserRow(result.rows[0]);
  if (!mapped.referralCode) {
    const code = await ensureReferralCodeForUser(mapped.id);
    if (code) mapped.referralCode = code;
  }
  return { user: mapped, status: 200 };
}
