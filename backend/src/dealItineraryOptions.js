import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { getPool } from "./db.js";
import { attachBookingToDeal, getDealById, insertDealEvent } from "./deals.js";

const dataDir = join(dirname(fileURLToPath(import.meta.url)), "..", "data");
const optionsFile = join(dataDir, "deal-itinerary-options.json");

const OPTION_STATUSES = ["DRAFT", "SENT", "SELECTED", "ARCHIVED"];

function loadJson(path, fallback) {
  if (!existsSync(path)) return fallback;
  return JSON.parse(readFileSync(path, "utf8"));
}

function saveJson(path, data) {
  mkdirSync(dataDir, { recursive: true });
  writeFileSync(path, JSON.stringify(data, null, 2));
}

function mapOptionRow(row, bookingExtras = {}) {
  return {
    id: row.id,
    dealId: row.deal_id ?? row.dealId,
    bookingId: row.booking_id ?? row.bookingId,
    label: row.label ?? "",
    sortOrder: Number(row.sort_order ?? row.sortOrder ?? 0),
    status: row.status ?? "DRAFT",
    packageSlug: row.package_slug ?? row.packageSlug ?? "",
    packageLabel: row.package_label ?? row.packageLabel ?? "",
    itineraryDayCount:
      row.itinerary_day_count ?? row.itineraryDayCount ?? bookingExtras.dayCount ?? null,
    firstSharedAt: row.first_shared_at
      ? row.first_shared_at.toISOString?.() ?? row.first_shared_at
      : row.firstSharedAt ?? null,
    lastSharedAt: row.last_shared_at
      ? row.last_shared_at.toISOString?.() ?? row.last_shared_at
      : row.lastSharedAt ?? null,
    shareToken: bookingExtras.shareToken ?? null,
    shareFinalizedAt: bookingExtras.shareFinalizedAt ?? null,
    destinationName: bookingExtras.destinationName ?? "",
    bookingStatus: bookingExtras.bookingStatus ?? "",
    isPrimary: Boolean(bookingExtras.isPrimary),
    createdAt: row.created_at?.toISOString?.() ?? row.createdAt,
    updatedAt: row.updated_at?.toISOString?.() ?? row.updatedAt,
  };
}

async function bookingExtrasByIds(bookingIds, primaryBookingId) {
  const extras = new Map();
  if (!bookingIds.length) return extras;

  const pool = getPool();
  if (!pool) {
    const bookings = loadJson(join(dataDir, "bookings.json"), []);
    for (const id of bookingIds) {
      const b = bookings.find((row) => row.id === id);
      if (!b) continue;
      extras.set(id, {
        shareToken: b.shareToken ?? null,
        shareFinalizedAt: b.finalizedAt ?? null,
        destinationName: b.destinationName ?? "",
        bookingStatus: b.status ?? "",
        dayCount: Array.isArray(b.days) ? b.days.length : null,
        isPrimary: id === primaryBookingId,
      });
    }
    return extras;
  }

  const result = await pool.query(
    `SELECT id, destination_name, status, share_token, finalized_at,
            jsonb_array_length(COALESCE(itinerary, '[]'::jsonb)) AS day_count
     FROM journey_bookings
     WHERE id = ANY($1::uuid[])`,
    [bookingIds],
  );
  for (const row of result.rows) {
    extras.set(row.id, {
      shareToken: row.share_token,
      shareFinalizedAt: row.finalized_at ? row.finalized_at.toISOString() : null,
      destinationName: row.destination_name ?? "",
      bookingStatus: row.status ?? "",
      dayCount: row.day_count != null ? Number(row.day_count) : null,
      isPrimary: row.id === primaryBookingId,
    });
  }
  return extras;
}

export async function listItineraryOptionsForDeal(dealId) {
  const deal = await getDealById(dealId);
  if (!deal) return [];

  const pool = getPool();
  let rows;
  if (!pool) {
    rows = loadJson(optionsFile, [])
      .filter((o) => o.dealId === dealId)
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  } else {
    const result = await pool.query(
      `SELECT * FROM deal_itinerary_options WHERE deal_id = $1 ORDER BY sort_order ASC, created_at ASC`,
      [dealId],
    );
    rows = result.rows;
  }

  const bookingIds = rows.map((r) => r.booking_id ?? r.bookingId).filter(Boolean);
  const extras = await bookingExtrasByIds(bookingIds, deal.bookingId);
  return rows.map((row) => {
    const bid = row.booking_id ?? row.bookingId;
    return mapOptionRow(row, extras.get(bid) ?? { isPrimary: bid === deal.bookingId });
  });
}

async function nextSortOrder(dealId, pool) {
  if (!pool) {
    const all = loadJson(optionsFile, []);
    const max = all
      .filter((o) => o.dealId === dealId)
      .reduce((m, o) => Math.max(m, Number(o.sortOrder) || 0), 0);
    return max + 1;
  }
  const result = await pool.query(
    `SELECT COALESCE(MAX(sort_order), 0) + 1 AS n FROM deal_itinerary_options WHERE deal_id = $1`,
    [dealId],
  );
  return Number(result.rows[0]?.n ?? 1);
}

function defaultOptionLabel(packageLabel, packageSlug, sortOrder) {
  const name = String(packageLabel || packageSlug || "Itinerary").trim();
  return `Option ${sortOrder} · ${name}`;
}

export async function ensureDealItineraryOptionsBackfill(dealId) {
  const deal = await getDealById(dealId);
  if (!deal?.bookingId) return;

  const existing = await listItineraryOptionsForDeal(dealId);
  if (existing.some((o) => o.bookingId === deal.bookingId)) return;

  const pool = getPool();
  const id = randomUUID();
  const now = new Date().toISOString();
  const row = {
    id,
    dealId,
    bookingId: deal.bookingId,
    label: defaultOptionLabel(deal.selectedPackageLabel, deal.selectedPackageSlug, 1),
    sortOrder: 1,
    status: "SELECTED",
    packageSlug: deal.selectedPackageSlug ?? "",
    packageLabel: deal.selectedPackageLabel ?? "",
    itineraryDayCount: deal.itineraryDayCount,
    firstSharedAt: null,
    lastSharedAt: null,
    createdAt: now,
    updatedAt: now,
  };

  if (!pool) {
    const all = loadJson(optionsFile, []);
    all.push(row);
    saveJson(optionsFile, all);
    return;
  }

  await pool.query(
    `INSERT INTO deal_itinerary_options (
       id, deal_id, booking_id, label, sort_order, status,
       package_slug, package_label, itinerary_day_count,
       first_shared_at, last_shared_at, created_at, updated_at
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
     ON CONFLICT (deal_id, booking_id) DO NOTHING`,
    [
      id,
      dealId,
      deal.bookingId,
      row.label,
      1,
      "SELECTED",
      row.packageSlug,
      row.packageLabel,
      row.itineraryDayCount,
      null,
      null,
      now,
      now,
    ],
  );
}

export async function addDealItineraryOption(dealId, bookingId, meta = {}) {
  const deal = await getDealById(dealId);
  if (!deal) return { error: "Deal not found.", status: 404 };

  const booking_id = String(bookingId ?? "").trim();
  if (!booking_id) return { error: "bookingId is required.", status: 400 };

  const existing = await listItineraryOptionsForDeal(dealId);
  if (existing.some((o) => o.bookingId === booking_id)) {
    return { error: "This booking is already linked to the deal.", status: 409 };
  }

  const pool = getPool();
  const sortOrder = await nextSortOrder(dealId, pool);
  const packageSlug = String(meta.packageSlug ?? meta.package_slug ?? "").trim();
  const packageLabel = String(meta.packageLabel ?? meta.package_label ?? "").trim();
  const itineraryDayCount =
    meta.itineraryDayCount != null
      ? Math.max(1, Math.round(Number(meta.itineraryDayCount)))
      : null;
  const label =
    String(meta.label ?? "").trim() ||
    defaultOptionLabel(packageLabel, packageSlug, sortOrder);

  const isFirst = existing.length === 0 && !deal.bookingId;
  const status = isFirst ? "SELECTED" : "DRAFT";
  const id = randomUUID();
  const now = new Date().toISOString();

  const record = {
    id,
    dealId,
    bookingId: booking_id,
    label,
    sortOrder,
    status,
    packageSlug,
    packageLabel,
    itineraryDayCount,
    firstSharedAt: null,
    lastSharedAt: null,
    createdAt: now,
    updatedAt: now,
  };

  if (!pool) {
    const all = loadJson(optionsFile, []);
    all.push(record);
    saveJson(optionsFile, all);
  } else {
    await pool.query(
      `INSERT INTO deal_itinerary_options (
         id, deal_id, booking_id, label, sort_order, status,
         package_slug, package_label, itinerary_day_count,
         first_shared_at, last_shared_at, created_at, updated_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
      [
        id,
        dealId,
        booking_id,
        label,
        sortOrder,
        status,
        packageSlug,
        packageLabel,
        itineraryDayCount,
        null,
        null,
        now,
        now,
      ],
    );
  }

  if (isFirst) {
    await attachBookingToDeal(dealId, booking_id, {
      packageSlug,
      packageLabel,
      itineraryDayCount,
    });
  }

  await insertDealEvent(pool, {
    id: randomUUID(),
    dealId,
    eventType: "itinerary_option_created",
    fromStatus: deal.status,
    toStatus: deal.status,
    message: `Itinerary option added: ${label}.`,
    metadata: { bookingId: booking_id, optionId: id, status },
    createdAt: now,
  });

  try {
    const { refreshCrmQuoteDraftForDeal } = await import("./crm/crmQuotes.js");
    await refreshCrmQuoteDraftForDeal(dealId);
  } catch (err) {
    console.error("crm quote refresh after itinerary add", err);
  }

  return { option: mapOptionRow(record, { isPrimary: isFirst }) };
}

export async function selectDealItineraryOption(dealId, optionId) {
  const deal = await getDealById(dealId);
  if (!deal) return { error: "Deal not found.", status: 404 };

  const options = await listItineraryOptionsForDeal(dealId);
  const option = options.find((o) => o.id === optionId);
  if (!option) return { error: "Itinerary option not found.", status: 404 };
  if (option.status === "ARCHIVED") {
    return { error: "Archived options cannot be set as primary.", status: 400 };
  }

  const pool = getPool();
  const now = new Date().toISOString();

  for (const o of options) {
    if (o.id === optionId) continue;
    let nextStatus = o.status;
    if (o.status === "SELECTED") nextStatus = o.lastSharedAt ? "SENT" : "DRAFT";
    if (!pool) {
      const all = loadJson(optionsFile, []);
      const idx = all.findIndex((row) => row.id === o.id);
      if (idx >= 0 && nextStatus !== o.status) {
        all[idx] = { ...all[idx], status: nextStatus, updatedAt: now };
        saveJson(optionsFile, all);
      }
    } else if (nextStatus !== o.status) {
      await pool.query(
        `UPDATE deal_itinerary_options SET status = $2, updated_at = $3 WHERE id = $1`,
        [o.id, nextStatus, now],
      );
    }
  }

  if (!pool) {
    const all = loadJson(optionsFile, []);
    const idx = all.findIndex((row) => row.id === optionId);
    if (idx >= 0) {
      all[idx] = { ...all[idx], status: "SELECTED", updatedAt: now };
      saveJson(optionsFile, all);
    }
  } else {
    await pool.query(
      `UPDATE deal_itinerary_options SET status = 'SELECTED', updated_at = $2 WHERE id = $1`,
      [optionId, now],
    );
  }

  await attachBookingToDeal(dealId, option.bookingId, {
    packageSlug: option.packageSlug,
    packageLabel: option.packageLabel,
    itineraryDayCount: option.itineraryDayCount,
  });

  await insertDealEvent(pool, {
    id: randomUUID(),
    dealId,
    eventType: "itinerary_option_selected",
    fromStatus: deal.status,
    toStatus: deal.status,
    message: `Primary itinerary set: ${option.label}.`,
    metadata: { bookingId: option.bookingId, optionId },
    createdAt: now,
  });

  return { ok: true };
}

export async function recordDealItineraryOptionShared(dealId, optionId) {
  const deal = await getDealById(dealId);
  if (!deal) return { error: "Deal not found.", status: 404 };

  const options = await listItineraryOptionsForDeal(dealId);
  const option = options.find((o) => o.id === optionId);
  if (!option) return { error: "Itinerary option not found.", status: 404 };

  const pool = getPool();
  const now = new Date();
  const nowIso = now.toISOString();
  const firstShared = option.firstSharedAt ?? nowIso;

  if (!pool) {
    const all = loadJson(optionsFile, []);
    const idx = all.findIndex((row) => row.id === optionId);
    if (idx >= 0) {
      all[idx] = {
        ...all[idx],
        status: all[idx].status === "SELECTED" ? "SELECTED" : "SENT",
        firstSharedAt: all[idx].firstSharedAt ?? nowIso,
        lastSharedAt: nowIso,
        updatedAt: nowIso,
      };
      saveJson(optionsFile, all);
    }
  } else {
    await pool.query(
      `UPDATE deal_itinerary_options
       SET status = CASE WHEN status = 'SELECTED' THEN 'SELECTED' ELSE 'SENT' END,
           first_shared_at = COALESCE(first_shared_at, $2),
           last_shared_at = $2,
           updated_at = $2
       WHERE id = $1`,
      [optionId, now],
    );
  }

  await insertDealEvent(pool, {
    id: randomUUID(),
    dealId,
    eventType: "itinerary_option_shared",
    fromStatus: deal.status,
    toStatus: deal.status,
    message: `Shared itinerary with customer: ${option.label}.`,
    metadata: { bookingId: option.bookingId, optionId },
    createdAt: nowIso,
  });

  const proposalStages = ["PROPOSAL_SENT", "REVISION_REQUESTED", "PAYMENT_PENDING", "CLOSED_WON"];
  if (!proposalStages.includes(deal.status)) {
    const { transitionDeal } = await import("./deals.js");
    await transitionDeal(dealId, {
      toStatus: "PROPOSAL_SENT",
      nextFollowUpAt: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
      message: `Itinerary shared: ${option.label}.`,
    });
  }

  return { ok: true };
}

export async function selectDealItineraryOptionByBookingId(bookingId) {
  const booking_id = String(bookingId ?? "").trim();
  if (!booking_id) return;

  const pool = getPool();
  let dealId;
  let optionId;

  if (!pool) {
    const all = loadJson(optionsFile, []);
    const match = all.find((o) => o.bookingId === booking_id && o.status !== "ARCHIVED");
    if (!match) return;
    dealId = match.dealId;
    optionId = match.id;
  } else {
    const result = await pool.query(
      `SELECT id, deal_id FROM deal_itinerary_options
       WHERE booking_id = $1 AND status != 'ARCHIVED'
       ORDER BY created_at DESC
       LIMIT 1`,
      [booking_id],
    );
    const row = result.rows[0];
    if (!row) return;
    dealId = row.deal_id;
    optionId = row.id;
  }

  const deal = await getDealById(dealId);
  if (!deal) return;
  if (deal.bookingId === booking_id) return;

  await selectDealItineraryOption(dealId, optionId);
}

export async function archiveDealItineraryOption(dealId, optionId) {
  const deal = await getDealById(dealId);
  if (!deal) return { error: "Deal not found.", status: 404 };

  const options = await listItineraryOptionsForDeal(dealId);
  const option = options.find((o) => o.id === optionId);
  if (!option) return { error: "Itinerary option not found.", status: 404 };
  if (option.status === "SELECTED" || option.bookingId === deal.bookingId) {
    return { error: "Set another option as primary before archiving.", status: 400 };
  }

  const pool = getPool();
  const now = new Date().toISOString();

  if (!pool) {
    const all = loadJson(optionsFile, []);
    const idx = all.findIndex((row) => row.id === optionId);
    if (idx >= 0) {
      all[idx] = { ...all[idx], status: "ARCHIVED", updatedAt: now };
      saveJson(optionsFile, all);
    }
  } else {
    await pool.query(
      `UPDATE deal_itinerary_options SET status = 'ARCHIVED', updated_at = $2 WHERE id = $1`,
      [optionId, now],
    );
  }

  try {
    const { refreshCrmQuoteDraftForDeal } = await import("./crm/crmQuotes.js");
    await refreshCrmQuoteDraftForDeal(dealId);
  } catch (err) {
    console.error("crm quote refresh after itinerary archive", err);
  }

  return { ok: true };
}

export { OPTION_STATUSES };
