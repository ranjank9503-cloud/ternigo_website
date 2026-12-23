import { randomBytes } from "node:crypto";
import { getPool } from "./db.js";

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function normalizeReferralCode(raw) {
  return String(raw ?? "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}

export function generateReferralCode(length = 8) {
  const bytes = randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i += 1) {
    out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return out;
}

async function referralCodeTaken(pool, code, client) {
  const db = client ?? pool;
  const result = await db.query(`SELECT id FROM users WHERE referral_code = $1 LIMIT 1`, [code]);
  return result.rows.length > 0;
}

/**
 * Assign a unique referral code to a user if they do not have one yet.
 */
export async function ensureReferralCodeForUser(userId, client) {
  const pool = getPool();
  if (!pool || !userId) return null;

  const db = client ?? pool;
  const existing = await db.query(`SELECT referral_code FROM users WHERE id = $1`, [userId]);
  const current = normalizeReferralCode(existing.rows[0]?.referral_code);
  if (current) return current;

  for (let attempt = 0; attempt < 12; attempt += 1) {
    const code = generateReferralCode(8);
    if (await referralCodeTaken(pool, code, db)) continue;
    await db.query(`UPDATE users SET referral_code = $2, updated_at = NOW() WHERE id = $1`, [
      userId,
      code,
    ]);
    return code;
  }
  return null;
}

export const REFERRAL_SIGNUP_BONUS_INR = 1000;

export async function findUserByReferralCode(code) {
  const normalized = normalizeReferralCode(code);
  if (!normalized || normalized.length < 4) {
    return { error: "Enter a valid referral code.", status: 400 };
  }

  const pool = getPool();
  if (!pool) {
    return { error: "Referral codes require database.", status: 503 };
  }

  const result = await pool.query(
    `SELECT id, username, full_name, email, phone, referral_code, created_at, updated_at
     FROM users WHERE referral_code = $1`,
    [normalized],
  );
  if (!result.rows[0]) {
    return { error: "Referral code not found.", status: 404 };
  }

  const row = result.rows[0];
  return {
    user: {
      id: row.id,
      fullName: row.full_name ?? "",
      email: row.email ?? "",
      phone: row.phone ?? "",
      referralCode: row.referral_code ?? normalized,
    },
    status: 200,
  };
}

export async function getReferralCodeForUser(userId) {
  const pool = getPool();
  if (!pool || !userId) return null;
  const ensured = await ensureReferralCodeForUser(userId);
  return ensured;
}
