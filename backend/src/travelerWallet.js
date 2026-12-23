import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { getPool } from "./db.js";
import { REFERRAL_SIGNUP_BONUS_INR } from "./referralCodes.js";
import { getTravelerPublicProfile, normalizePhoneUsername } from "./users.js";

const dataDir = join(dirname(fileURLToPath(import.meta.url)), "..", "data");
const walletFile = join(dataDir, "traveler-wallets.json");

function loadWalletStore() {
  if (!existsSync(walletFile)) {
    return { balances: {}, ledger: [] };
  }
  const raw = JSON.parse(readFileSync(walletFile, "utf8"));
  return {
    balances: raw.balances && typeof raw.balances === "object" ? raw.balances : {},
    ledger: Array.isArray(raw.ledger) ? raw.ledger : [],
  };
}

function saveWalletStore(store) {
  mkdirSync(dataDir, { recursive: true });
  writeFileSync(walletFile, JSON.stringify(store, null, 2));
}

function inrToPaise(inr) {
  const n = Math.round(Number(inr));
  if (!Number.isFinite(n) || n <= 0) return 0;
  return n * 100;
}

function mapLedgerRow(row) {
  const createdAt =
    row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at ?? "");
  return {
    id: row.id,
    userId: row.user_id ?? row.userId,
    deltaPaise: row.delta_paise ?? row.deltaPaise,
    balanceAfterPaise: row.balance_after_paise ?? row.balanceAfterPaise,
    entryType: row.entry_type ?? row.entryType,
    note: row.note ?? "",
    bookingId: row.booking_id ?? row.bookingId ?? null,
    adminId: row.admin_id ?? row.adminId ?? null,
    createdAt,
  };
}

export async function getTravelerWalletSummary(userId) {
  const user = await getTravelerPublicProfile(userId);
  if (!user) {
    return { error: "Account not found.", status: 404 };
  }

  const pool = getPool();
  if (!pool) {
    const store = loadWalletStore();
    const balancePaise = Number(store.balances[userId]) || 0;
    const ledger = store.ledger
      .filter((e) => e.userId === userId)
      .slice()
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 20)
      .map(mapLedgerRow);
    return {
      balancePaise,
      balanceInr: Math.floor(balancePaise / 100),
      ledger,
      status: 200,
    };
  }

  const walletRow = await pool.query(
    `SELECT balance_paise FROM traveler_wallets WHERE user_id = $1`,
    [userId],
  );
  const balancePaise = walletRow.rows[0] ? Number(walletRow.rows[0].balance_paise) || 0 : 0;

  const ledgerResult = await pool.query(
    `SELECT id, user_id, delta_paise, balance_after_paise, entry_type, note,
            booking_id, admin_id, created_at
     FROM traveler_wallet_ledger
     WHERE user_id = $1
     ORDER BY created_at DESC
     LIMIT 20`,
    [userId],
  );

  return {
    balancePaise,
    balanceInr: Math.floor(balancePaise / 100),
    ledger: ledgerResult.rows.map(mapLedgerRow),
    status: 200,
  };
}

async function ensureWalletRow(pool, userId, client) {
  const db = client ?? pool;
  await db.query(
    `INSERT INTO traveler_wallets (user_id, balance_paise, updated_at)
     VALUES ($1, 0, NOW())
     ON CONFLICT (user_id) DO NOTHING`,
    [userId],
  );
}

export async function creditTravelerWallet({
  userId,
  amountInr,
  note = "",
  adminId = null,
  entryType = "credit_admin",
}) {
  const amountPaise = inrToPaise(amountInr);
  if (!userId) {
    return { error: "User is required.", status: 400 };
  }
  if (amountPaise <= 0) {
    return { error: "Credit amount must be at least ₹1.", status: 400 };
  }

  const user = await getTravelerPublicProfile(userId);
  if (!user) {
    return { error: "Traveler account not found.", status: 404 };
  }

  const pool = getPool();
  const entryId = randomUUID();
  const createdAt = new Date().toISOString();
  const trimmedNote = String(note ?? "").trim().slice(0, 500);
  const ledgerEntryType = String(entryType ?? "credit_admin").trim() || "credit_admin";

  if (!pool) {
    const store = loadWalletStore();
    const prev = Number(store.balances[userId]) || 0;
    const balanceAfter = prev + amountPaise;
    store.balances[userId] = balanceAfter;
    store.ledger.push({
      id: entryId,
      userId,
      deltaPaise: amountPaise,
      balanceAfterPaise: balanceAfter,
      entryType: ledgerEntryType,
      note: trimmedNote,
      bookingId: null,
      adminId,
      createdAt,
    });
    saveWalletStore(store);
    return {
      balancePaise: balanceAfter,
      balanceInr: Math.floor(balanceAfter / 100),
      ledgerEntry: mapLedgerRow({
        id: entryId,
        userId,
        deltaPaise: amountPaise,
        balanceAfterPaise: balanceAfter,
        entryType: ledgerEntryType,
        note: trimmedNote,
        bookingId: null,
        adminId,
        createdAt,
      }),
      status: 200,
    };
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await ensureWalletRow(pool, userId, client);
    const locked = await client.query(
      `SELECT balance_paise FROM traveler_wallets WHERE user_id = $1 FOR UPDATE`,
      [userId],
    );
    const prev = Number(locked.rows[0]?.balance_paise) || 0;
    const balanceAfter = prev + amountPaise;
    await client.query(
      `UPDATE traveler_wallets SET balance_paise = $2, updated_at = NOW() WHERE user_id = $1`,
      [userId, balanceAfter],
    );
    await client.query(
      `INSERT INTO traveler_wallet_ledger (
         id, user_id, delta_paise, balance_after_paise, entry_type, note, booking_id, admin_id, created_at
       ) VALUES ($1, $2, $3, $4, $5, $6, NULL, $7, NOW())`,
      [entryId, userId, amountPaise, balanceAfter, ledgerEntryType, trimmedNote, adminId],
    );
    await client.query("COMMIT");
    return {
      balancePaise: balanceAfter,
      balanceInr: Math.floor(balanceAfter / 100),
      ledgerEntry: mapLedgerRow({
        id: entryId,
        userId,
        deltaPaise: amountPaise,
        balanceAfterPaise: balanceAfter,
        entryType: ledgerEntryType,
        note: trimmedNote,
        bookingId: null,
        adminId,
        createdAt,
      }),
      status: 200,
    };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Debit wallet for a booking. Caller must verify auth userId matches booking owner.
 */
export async function debitTravelerWalletForBooking({
  userId,
  bookingId,
  amountInr,
  note = "",
  adminId = null,
}) {
  const amountPaise = inrToPaise(amountInr);
  if (!userId || !bookingId) {
    return { error: "Invalid wallet debit request.", status: 400 };
  }
  if (amountPaise <= 0) {
    return { appliedInr: 0, appliedPaise: 0, status: 200 };
  }

  const pool = getPool();
  const entryId = randomUUID();
  const createdAt = new Date().toISOString();
  const trimmedNote = String(note ?? "").trim().slice(0, 500) || "Applied to booking";

  if (!pool) {
    const store = loadWalletStore();
    const prev = Number(store.balances[userId]) || 0;
    if (prev < amountPaise) {
      return { error: "Insufficient wallet balance.", status: 400 };
    }
    const balanceAfter = prev - amountPaise;
    store.balances[userId] = balanceAfter;
    store.ledger.push({
      id: entryId,
      userId,
      deltaPaise: -amountPaise,
      balanceAfterPaise: balanceAfter,
      entryType: adminId ? "debit_booking_admin" : "debit_booking",
      note: trimmedNote,
      bookingId,
      adminId: adminId || null,
      createdAt,
    });
    saveWalletStore(store);
    return { appliedInr: Math.floor(amountPaise / 100), appliedPaise: amountPaise, status: 200 };
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await ensureWalletRow(pool, userId, client);
    const locked = await client.query(
      `SELECT balance_paise FROM traveler_wallets WHERE user_id = $1 FOR UPDATE`,
      [userId],
    );
    const prev = Number(locked.rows[0]?.balance_paise) || 0;
    if (prev < amountPaise) {
      await client.query("ROLLBACK");
      return { error: "Insufficient wallet balance.", status: 400 };
    }
    const balanceAfter = prev - amountPaise;
    await client.query(
      `UPDATE traveler_wallets SET balance_paise = $2, updated_at = NOW() WHERE user_id = $1`,
      [userId, balanceAfter],
    );
    const entryType = adminId ? "debit_booking_admin" : "debit_booking";
    await client.query(
      `INSERT INTO traveler_wallet_ledger (
         id, user_id, delta_paise, balance_after_paise, entry_type, note, booking_id, admin_id, created_at
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())`,
      [entryId, userId, -amountPaise, balanceAfter, entryType, trimmedNote, bookingId, adminId],
    );
    await client.query("COMMIT");
    return { appliedInr: Math.floor(amountPaise / 100), appliedPaise: amountPaise, status: 200 };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

export async function searchTravelersForWallet(query) {
  const q = String(query ?? "").trim();
  if (!q || q.length < 3) {
    return { travelers: [], status: 200 };
  }

  const pool = getPool();
  const phoneDigits = String(q).replace(/\D/g, "");

  if (!pool) {
    return { travelers: [], status: 200 };
  }

  const pattern = `%${q}%`;
  const clauses = [
    "LOWER(full_name) LIKE LOWER($1)",
    "LOWER(email) LIKE LOWER($1)",
    "LOWER(username) LIKE LOWER($1)",
  ];
  const params = [pattern];
  if (phoneDigits.length >= 3) {
    params.push(`%${phoneDigits}%`);
    clauses.push(`regexp_replace(COALESCE(phone, ''), '\\D', '', 'g') LIKE $${params.length}`);
  }

  const result = await pool.query(
    `SELECT id, username, full_name, email, phone, referral_code, created_at
     FROM users
     WHERE ${clauses.join(" OR ")}
     ORDER BY created_at DESC
     LIMIT 15`,
    params,
  );

  const travelers = result.rows.map((row) => ({
    id: row.id,
    fullName: row.full_name ?? "",
    email: row.email ?? "",
    phone: row.phone ?? "",
    referralCode: row.referral_code ?? "",
  }));

  return { travelers, status: 200 };
}

/** Credit referrer when a new traveler signs up with their code (same DB transaction as signup). */
export async function creditReferrerSignupBonusTx(
  client,
  { referrerUserId, newUserId, newUserFullName },
) {
  const pool = getPool();
  if (!pool || !client) {
    throw new Error("Referral wallet credit requires database.");
  }
  const amountPaise = inrToPaise(REFERRAL_SIGNUP_BONUS_INR);
  if (amountPaise <= 0) return;

  const entryId = randomUUID();
  const trimmedNote = `Referral signup bonus — ${String(newUserFullName ?? "New member").trim()} (${newUserId})`.slice(
    0,
    500,
  );

  await ensureWalletRow(pool, referrerUserId, client);
  const locked = await client.query(
    `SELECT balance_paise FROM traveler_wallets WHERE user_id = $1 FOR UPDATE`,
    [referrerUserId],
  );
  const prev = Number(locked.rows[0]?.balance_paise) || 0;
  const balanceAfter = prev + amountPaise;
  await client.query(
    `UPDATE traveler_wallets SET balance_paise = $2, updated_at = NOW() WHERE user_id = $1`,
    [referrerUserId, balanceAfter],
  );
  await client.query(
    `INSERT INTO traveler_wallet_ledger (
       id, user_id, delta_paise, balance_after_paise, entry_type, note, booking_id, admin_id, created_at
     ) VALUES ($1, $2, $3, $4, 'credit_referral_signup', $5, NULL, NULL, NOW())`,
    [entryId, referrerUserId, amountPaise, balanceAfter, trimmedNote],
  );
}
