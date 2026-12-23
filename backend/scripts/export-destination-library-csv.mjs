#!/usr/bin/env node
/**
 * Export full destination library CSV (images, rooms, details).
 *   node scripts/export-destination-library-csv.mjs
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildActivityDescription,
  buildHotelDescription,
  enrichDestinationSeed,
  resolveImageUrl,
} from "./destination-library-enrichment.mjs";

const dataDir = join(dirname(fileURLToPath(import.meta.url)), "..", "data");
const seedPath = join(dataDir, "destination-library-seed.json");
const outPath = join(dataDir, "destination-library-seed.csv");
const flatPath = join(dataDir, "destination-library-seed-flat.csv");

function esc(v, { singleLine = false } = {}) {
  let s = v == null ? "" : String(v);
  if (singleLine) s = s.replace(/\s+/g, " ").trim();
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

const raw = JSON.parse(readFileSync(seedPath, "utf8"));
const seed = enrichDestinationSeed(raw);

const headers = [
  "destination_slug",
  "library_id",
  "type",
  "name",
  "location",
  "stay_tier",
  "room_type",
  "room_details",
  "meal_plan",
  "upgrade_title",
  "upgrade_price_inr",
  "duration",
  "includes",
  "default_time_slot",
  "inclusion",
  "price_inr",
  "meal_type",
  "highlights",
  "description_short",
  "description_full",
  "image_url",
  "gallery_url_1",
  "gallery_url_2",
  "gallery_url_3",
];

const rows = [headers];

for (const dest of seed.destinations) {
  const prefix = dest.slug;

  (dest.hotels ?? []).forEach((hotel, index) => {
    const id = `${prefix}-hotel-${String(index + 1).padStart(2, "0")}`;
    const imageUrl = resolveImageUrl(hotel.image);
    const gallery = (hotel.gallery ?? []).map((g) => resolveImageUrl(g));
    rows.push([
      prefix,
      id,
      "hotel",
      hotel.name,
      hotel.location,
      hotel.stayTier ?? "",
      hotel.roomType ?? "",
      hotel.roomDetails ?? "",
      hotel.mealPlan ?? "breakfast",
      hotel.upgradeTitle ?? "",
      hotel.upgradePrice ?? "",
      "",
      "",
      "noon_to_evening",
      "included",
      "",
      hotel.mealPlan ?? "breakfast",
      Array.isArray(hotel.highlights) ? hotel.highlights.join(" | ") : "",
      hotel.description ?? "",
      buildHotelDescription(hotel),
      imageUrl ?? "",
      gallery[0] ?? "",
      gallery[1] ?? "",
      gallery[2] ?? "",
    ]);
  });

  (dest.activities ?? []).forEach((activity, index) => {
    const id = `${prefix}-activity-${String(index + 1).padStart(2, "0")}`;
    const inclusion = activity.inclusion === "optional" ? "optional" : "included";
    const imageUrl = resolveImageUrl(activity.image);
    const gallery = (activity.gallery ?? []).map((g) => resolveImageUrl(g));
    rows.push([
      prefix,
      id,
      "activity",
      activity.name,
      activity.location ?? "",
      "",
      "",
      "",
      "",
      "",
      "",
      activity.duration ?? "",
      Array.isArray(activity.includes) ? activity.includes.join(" | ") : "",
      activity.defaultTimeSlot ?? "morning",
      inclusion,
      activity.price ?? "",
      activity.mealType ?? "",
      Array.isArray(activity.highlights) ? activity.highlights.join(" | ") : "",
      activity.description ?? "",
      buildActivityDescription(activity),
      imageUrl ?? "",
      gallery[0] ?? "",
      gallery[1] ?? "",
      gallery[2] ?? "",
    ]);
  });
}

const csv = `${rows.map((r) => r.map((c) => esc(c)).join(",")).join("\n")}\n`;
writeFileSync(outPath, csv);

const flatHeaders = [
  "destination_slug",
  "library_id",
  "type",
  "name",
  "location",
  "stay_tier",
  "room_type",
  "room_details",
  "meal_plan",
  "upgrade_title",
  "upgrade_price_inr",
  "duration",
  "includes",
  "default_time_slot",
  "inclusion",
  "price_inr",
  "meal_type",
  "highlights",
  "description",
  "image_url",
  "gallery_urls",
];
const flatRows = [flatHeaders];
for (const dest of seed.destinations) {
  const prefix = dest.slug;
  (dest.hotels ?? []).forEach((hotel, index) => {
    const id = `${prefix}-hotel-${String(index + 1).padStart(2, "0")}`;
    const gallery = (hotel.gallery ?? []).map((g) => resolveImageUrl(g)).filter(Boolean);
    flatRows.push([
      prefix,
      id,
      "hotel",
      hotel.name,
      hotel.location,
      hotel.stayTier ?? "",
      hotel.roomType ?? "",
      hotel.roomDetails ?? "",
      hotel.mealPlan ?? "breakfast",
      hotel.upgradeTitle ?? "",
      hotel.upgradePrice ?? "",
      "",
      "",
      "noon_to_evening",
      "included",
      "",
      hotel.mealPlan ?? "breakfast",
      Array.isArray(hotel.highlights) ? hotel.highlights.join(" | ") : "",
      buildHotelDescription(hotel),
      resolveImageUrl(hotel.image) ?? "",
      gallery.join(" | "),
    ]);
  });
  (dest.activities ?? []).forEach((activity, index) => {
    const id = `${prefix}-activity-${String(index + 1).padStart(2, "0")}`;
    const inclusion = activity.inclusion === "optional" ? "optional" : "included";
    const gallery = (activity.gallery ?? []).map((g) => resolveImageUrl(g)).filter(Boolean);
    flatRows.push([
      prefix,
      id,
      "activity",
      activity.name,
      activity.location ?? "",
      "",
      "",
      "",
      "",
      "",
      "",
      activity.duration ?? "",
      Array.isArray(activity.includes) ? activity.includes.join(" | ") : "",
      activity.defaultTimeSlot ?? "morning",
      inclusion,
      activity.price ?? "",
      activity.mealType ?? "",
      Array.isArray(activity.highlights) ? activity.highlights.join(" | ") : "",
      buildActivityDescription(activity),
      resolveImageUrl(activity.image) ?? "",
      gallery.join(" | "),
    ]);
  });
}
const flatCsv = `${flatRows.map((r) => r.map((c) => esc(c, { singleLine: true })).join(",")).join("\n")}\n`;
writeFileSync(flatPath, flatCsv);

console.log(`Wrote ${rows.length - 1} rows to ${outPath}`);
console.log(`Wrote ${flatRows.length - 1} rows (one line each) to ${flatPath}`);
