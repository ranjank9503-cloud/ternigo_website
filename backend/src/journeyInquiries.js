import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { getPool } from "./db.js";
import { createDealFromInquiry } from "./deals.js";
import {
  getDurationNames,
  getInquiryDestinationNames,
  getTravelStyleNames,
} from "./catalog.js";
import { normalizeAttribution } from "./leadAttribution.js";
import { normalizeTripContext } from "./tripContext.js";

const dataDir = join(dirname(fileURLToPath(import.meta.url)), "..", "data");
const dataFile = join(dataDir, "inquiries.json");

function loadInquiries() {
  if (!existsSync(dataFile)) return [];
  return JSON.parse(readFileSync(dataFile, "utf8"));
}

function saveInquiryToFile(inquiry) {
  mkdirSync(dataDir, { recursive: true });
  const all = loadInquiries();
  all.push(inquiry);
  writeFileSync(dataFile, JSON.stringify(all, null, 2));
}

async function saveInquiryToDb(inquiry) {
  const pool = getPool();
  if (!pool) {
    if (process.env.VERCEL) {
      throw new Error(
        "DATABASE_URL is not set. Add a Postgres URL (e.g. Neon) in the Vercel project env vars.",
      );
    }
    saveInquiryToFile(inquiry);
    return;
  }

  await pool.query(
    `INSERT INTO journey_inquiries (
       id, destination, travel_style, duration, full_name, email, phone, notes,
       package_slug, package_label, itinerary_day_count, trip_context, attribution, created_at
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::jsonb, $13::jsonb, $14)`,
    [
      inquiry.id,
      inquiry.destination,
      inquiry.travelStyle,
      inquiry.duration,
      inquiry.fullName,
      inquiry.email,
      inquiry.phone,
      inquiry.notes,
      inquiry.packageSlug ?? "",
      inquiry.packageLabel ?? "",
      inquiry.itineraryDayCount ?? null,
      JSON.stringify(inquiry.tripContext ?? {}),
      JSON.stringify(inquiry.attribution ?? {}),
      inquiry.createdAt,
    ],
  );
}

export async function createJourneyInquiry(body) {
  const destination = String(body.destination ?? "").trim();
  const travelStyle = String(body.travelStyle ?? "").trim();
  const duration = String(body.duration ?? "").trim();

  if (!getInquiryDestinationNames().has(destination)) {
    return { error: "Invalid destination.", status: 400 };
  }
  if (!getTravelStyleNames().has(travelStyle)) {
    return { error: "Invalid travel style.", status: 400 };
  }
  if (!getDurationNames().has(duration)) {
    return { error: "Invalid duration.", status: 400 };
  }

  const fullName = String(body.fullName ?? "").trim();
  const email = String(body.email ?? "").trim();
  const phone = String(body.phone ?? "").trim();
  const notes = String(body.notes ?? "").trim();
  const packageSlug = String(body.packageSlug ?? "").trim().toLowerCase();
  const packageLabel = String(body.packageLabel ?? "").trim();
  const itineraryDayCountRaw = body.itineraryDayCount;
  const itineraryDayCount =
    itineraryDayCountRaw != null && itineraryDayCountRaw !== ""
      ? Number(itineraryDayCountRaw)
      : null;
  const tripContext = normalizeTripContext(body.tripContext ?? {});
  const tripSource = tripContext.source === "planner" ? "planner" : "homepage";
  const attribution = normalizeAttribution(body.attribution ?? {}, { channel: tripSource });

  if (!fullName || !email || !phone) {
    return { error: "Name, email, and phone are required.", status: 400 };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: "Invalid email address.", status: 400 };
  }

  const inquiry = {
    id: randomUUID(),
    destination,
    travelStyle,
    duration,
    fullName,
    email,
    phone,
    notes,
    packageSlug,
    packageLabel,
    itineraryDayCount:
      itineraryDayCount != null && Number.isFinite(itineraryDayCount) && itineraryDayCount > 0
        ? Math.round(itineraryDayCount)
        : null,
    tripContext,
    attribution,
    createdAt: new Date().toISOString(),
  };

  await saveInquiryToDb(inquiry);
  try {
    await createDealFromInquiry(inquiry);
  } catch (err) {
    console.error("deal from inquiry error", err);
  }
  return { inquiry, status: 201 };
}

export async function listJourneyInquiries() {
  const pool = getPool();
  if (!pool) {
    return loadInquiries()
      .slice()
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  const result = await pool.query(
    `SELECT id, destination, travel_style, duration, full_name, email, phone, notes,
            package_slug, package_label, itinerary_day_count, trip_context, created_at
     FROM journey_inquiries
     ORDER BY created_at DESC`,
  );

  return result.rows.map((row) => ({
    id: row.id,
    destination: row.destination,
    travelStyle: row.travel_style,
    duration: row.duration,
    fullName: row.full_name ?? "",
    email: row.email ?? "",
    phone: row.phone ?? "",
    notes: row.notes ?? "",
    packageSlug: row.package_slug ?? "",
    packageLabel: row.package_label ?? "",
    itineraryDayCount: row.itinerary_day_count ?? null,
    tripContext: row.trip_context ?? {},
    createdAt: row.created_at.toISOString(),
  }));
}
