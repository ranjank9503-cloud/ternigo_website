import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { contactBlobMatches, phoneDigitsOnly } from "./contactSearch.js";
import { searchDealsByContact } from "./deals.js";
import { resolveDealAttribution } from "./leadAttribution.js";
import { getPool } from "./db.js";
import { normalizePhoneUsername } from "./users.js";
import { getTravelerWalletSummary, searchTravelersForWallet } from "./travelerWallet.js";

const dataDir = join(dirname(fileURLToPath(import.meta.url)), "..", "data");

function normalizeEmail(email) {
  return String(email ?? "").trim().toLowerCase();
}

function contactKey(email, phone) {
  const e = normalizeEmail(email);
  const p = normalizePhoneUsername(phone);
  if (e) return `e:${e}`;
  if (p) return `p:${p}`;
  return "";
}

function mapDealForSearch(deal) {
  const attribution = resolveDealAttribution(deal);
  return {
    id: deal.id,
    dealNumber: deal.dealNumber,
    status: deal.status,
    sourceType: deal.sourceType,
    contactName: deal.contactName,
    contactEmail: deal.contactEmail,
    contactPhone: deal.contactPhone,
    destinationLabel: deal.destinationLabel,
    createdAt: deal.createdAt,
    bookingId: deal.bookingId,
    attribution,
  };
}

async function loadUsersFile() {
  const file = join(dataDir, "users.json");
  if (!existsSync(file)) return [];
  return JSON.parse(readFileSync(file, "utf8"));
}

/**
 * Admin CRM: search traveler accounts and related deals (incl. attribution).
 */
export async function searchCustomers(query) {
  const q = String(query ?? "").trim();
  if (q.length < 2) {
    return { error: "Enter at least 2 characters (name, email, or phone).", status: 400 };
  }

  const pool = getPool();
  const phoneDigits = phoneDigitsOnly(q);
  const qLower = q.toLowerCase();

  let travelers = [];
  if (pool) {
    const walletSearch = await searchTravelersForWallet(q);
    travelers = walletSearch.travelers;
  } else {
    const all = await loadUsersFile();
    travelers = all
      .filter((u) =>
        contactBlobMatches(q, [u.fullName, u.email, u.phone, u.username]),
      )
      .slice(0, 20)
      .map((u) => ({
        id: u.id,
        fullName: u.fullName ?? "",
        email: u.email ?? "",
        phone: u.phone ?? u.username ?? "",
        referralCode: u.referralCode ?? "",
      }));
  }

  const deals = await searchDealsByContact(q);
  const dealsMapped = deals.map(mapDealForSearch);

  const byKey = new Map();

  for (const t of travelers) {
    const key = contactKey(t.email, t.phone) || `u:${t.id}`;
    let wallet = { balanceInr: 0 };
    if (pool) {
      wallet = await getTravelerWalletSummary(t.id);
    }
    byKey.set(key, {
      key,
      userId: t.id,
      fullName: t.fullName,
      email: t.email,
      phone: t.phone,
      referralCode: t.referralCode ?? "",
      balanceInr: wallet.balanceInr ?? 0,
      deals: [],
    });
  }

  for (const deal of dealsMapped) {
    const key = contactKey(deal.contactEmail, deal.contactPhone) || `deal:${deal.id}`;
    let row = byKey.get(key);
    if (!row) {
      row = {
        key,
        userId: null,
        fullName: deal.contactName,
        email: deal.contactEmail,
        phone: deal.contactPhone,
        referralCode: "",
        balanceInr: null,
        deals: [],
      };
      byKey.set(key, row);
    }
    if (!row.fullName && deal.contactName) row.fullName = deal.contactName;
    if (!row.deals.some((d) => d.id === deal.id)) {
      row.deals.push(deal);
    }
  }

  // Attach deals to traveler rows by email/phone match
  for (const row of byKey.values()) {
    if (!row.userId) continue;
    const e = normalizeEmail(row.email);
    const p = normalizePhoneUsername(row.phone);
    for (const deal of dealsMapped) {
      if (row.deals.some((d) => d.id === deal.id)) continue;
      const matchEmail = e && normalizeEmail(deal.contactEmail) === e;
      const matchPhone =
        p && normalizePhoneUsername(deal.contactPhone) === p;
      if (matchEmail || matchPhone) {
        row.deals.push(deal);
      }
    }
  }

  for (const row of byKey.values()) {
    row.deals.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  }

  function matchScore(row) {
    const name = String(row.fullName ?? "").toLowerCase();
    const email = normalizeEmail(row.email);
    let score = 0;
    if (name === qLower) score += 100;
    else if (name.startsWith(qLower)) score += 80;
    else if (name.includes(qLower)) score += 50;
    if (email === qLower) score += 90;
    else if (email.includes(qLower)) score += 40;
    if (phoneDigits.length >= 3) {
      const phone = phoneDigitsOnly(row.phone);
      if (phone === phoneDigits) score += 100;
      else if (phone.includes(phoneDigits)) score += 60;
    }
    return score;
  }

  const customers = [...byKey.values()]
    .filter((row) => matchScore(row) > 0 || row.deals.length > 0)
    .sort((a, b) => {
      const scoreDiff = matchScore(b) - matchScore(a);
      if (scoreDiff !== 0) return scoreDiff;
      const aLatest = a.deals[0]?.createdAt ?? "";
      const bLatest = b.deals[0]?.createdAt ?? "";
      return String(bLatest).localeCompare(String(aLatest));
    });

  return {
    query: q,
    customers,
    dealCount: dealsMapped.length,
    status: 200,
  };
}
