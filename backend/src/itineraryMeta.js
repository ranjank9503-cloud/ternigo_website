import { randomUUID } from "node:crypto";
import { normalizeActivityLibraryDetails } from "./activityLibraryMeta.js";

export const INCLUSIONS = new Set(["included", "optional"]);

export const MEAL_TYPES = new Set(["breakfast", "lunch", "dinner", "snack", "other"]);

export const TIME_SLOTS = new Set([
  "morning",
  "noon",
  "evening",
  "full_day",
  "morning_to_noon",
  "noon_to_evening",
  "morning_to_evening",
]);

export const TRANSPORT_MODES = new Set(["ferry", "flight", "car", "train", "boat"]);

export const LIBRARY_ITEM_TYPES = new Set([
  "place",
  "hotel",
  "activity",
  "restaurant",
  "transport",
]);

function normalizeStringArray(value) {
  if (!Array.isArray(value)) return undefined;
  const items = value.map((v) => String(v ?? "").trim()).filter(Boolean);
  return items.length ? items : undefined;
}

export function normalizeLibraryItemType(value) {
  const type = String(value ?? "").trim().toLowerCase();
  return LIBRARY_ITEM_TYPES.has(type) ? type : undefined;
}

export function normalizeInclusion(value) {
  const inclusion = String(value ?? "included").trim().toLowerCase();
  return INCLUSIONS.has(inclusion) ? inclusion : "included";
}

export function normalizeMealType(value) {
  const mealType = String(value ?? "").trim().toLowerCase();
  return MEAL_TYPES.has(mealType) ? mealType : undefined;
}

export function normalizePrice(value) {
  if (value === undefined || value === null || value === "") return undefined;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return undefined;
  return Math.round(n);
}

export function normalizeTimeSlot(value) {
  const slot = String(value ?? "").trim().toLowerCase();
  return TIME_SLOTS.has(slot) ? slot : undefined;
}

/** Map free-text time labels to structured slots (mirrors frontend timeSlotInfer). */
export function inferTimeSlotFromLabel(label) {
  const t = String(label ?? "").trim().toLowerCase();
  if (!t) return undefined;
  if (t.includes("full") && t.includes("day")) return "full_day";
  if (t === "day" || t === "all day") return "full_day";
  if (t.includes("morning") && t.includes("evening")) return "morning_to_evening";
  if (t.includes("morning") && (t.includes("noon") || t.includes("afternoon")))
    return "morning_to_noon";
  if ((t.includes("noon") || t.includes("afternoon")) && t.includes("evening"))
    return "noon_to_evening";
  if (t.includes("sunset") || t.includes("evening") || t.includes("night")) return "evening";
  if (t.includes("afternoon") || t.includes("noon")) return "noon";
  if (t.includes("morning")) return "morning";
  return undefined;
}

export function normalizeTransportMode(value) {
  const mode = String(value ?? "").trim().toLowerCase();
  return TRANSPORT_MODES.has(mode) ? mode : undefined;
}

/** @param {unknown} activity */
export function normalizeActivity(activity, { allowSelected = false } = {}) {
  const time = String(activity?.time ?? "").trim();
  const title = String(activity?.title ?? "").trim();
  const inclusion = normalizeInclusion(activity?.inclusion);
  const out = { time, title, inclusion };
  const timeSlot = normalizeTimeSlot(activity?.timeSlot);
  if (timeSlot) out.timeSlot = timeSlot;
  const description = String(activity?.description ?? "").trim();
  if (description) out.description = description;
  const image = String(activity?.image ?? "").trim();
  if (image) out.image = image;
  if (activity?.leisure === true) out.leisure = true;
  const mealType = normalizeMealType(activity?.mealType);
  if (mealType) out.mealType = mealType;
  if (allowSelected && activity?.selected === true) out.selected = true;
  if (allowSelected && activity?.selected === false) out.selected = false;
  const price = normalizePrice(activity?.price);
  if (price !== undefined) out.price = price;
  const itemType = normalizeLibraryItemType(activity?.itemType);
  if (itemType) out.itemType = itemType;
  const stayTier = String(activity?.stayTier ?? "").trim();
  if (stayTier) out.stayTier = stayTier;
  const upgradeTitle = String(activity?.upgradeTitle ?? "").trim();
  if (upgradeTitle) out.upgradeTitle = upgradeTitle;
  const upgradePrice = normalizePrice(activity?.upgradePrice);
  if (upgradePrice !== undefined) out.upgradePrice = upgradePrice;
  const propertySlug = String(activity?.propertySlug ?? "").trim();
  if (propertySlug) out.propertySlug = propertySlug;
  const roomTypeName = String(activity?.roomTypeName ?? "").trim();
  if (roomTypeName) out.roomTypeName = roomTypeName;
  const roomDescription = String(activity?.roomDescription ?? "").trim();
  if (roomDescription) out.roomDescription = roomDescription;
  const mealPlan = String(activity?.mealPlan ?? "").trim();
  if (mealPlan) out.mealPlan = mealPlan;
  const stayPrice = normalizePrice(activity?.stayPrice);
  if (stayPrice !== undefined) out.stayPrice = stayPrice;
  if (allowSelected && activity?.upgradeSelected === true) out.upgradeSelected = true;
  if (allowSelected && activity?.upgradeSelected === false) out.upgradeSelected = false;
  const gallery = normalizeStringArray(activity?.gallery);
  if (gallery) out.gallery = gallery;
  const activityDetails = normalizeActivityLibraryDetails(activity?.activityDetails);
  if (activityDetails) out.activityDetails = activityDetails;
  const virtualTourUrl = normalizeVirtualTourUrlField(activity?.virtualTourUrl);
  if (virtualTourUrl) out.virtualTourUrl = virtualTourUrl;
  return out;
}

function normalizeVirtualTourUrlField(value) {
  const trimmed = String(value ?? "").trim();
  if (!trimmed) return undefined;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "https:") return undefined;
    return url.toString();
  } catch {
    return undefined;
  }
}

/** @param {unknown} segment */
export function normalizeSegment(segment, index) {
  const locationName = String(segment?.locationName ?? "").trim();
  if (!locationName) {
    return { error: `Segment #${index + 1}: location name is required.` };
  }
  const nights = Number.parseInt(String(segment?.nights ?? 1), 10);
  const id = String(segment?.id ?? "").trim() || randomUUID();
  return {
    value: {
      id,
      locationName,
      nights: Number.isNaN(nights) || nights < 1 ? 1 : nights,
    },
  };
}

/** @param {unknown} stop */
export function normalizeRouteStop(stop, index) {
  const label = String(stop?.label ?? "").trim();
  if (!label) {
    return { error: `Route stop #${index + 1}: label is required.` };
  }
  const transportToNext = normalizeTransportMode(stop?.transportToNext);
  const transportLabel = String(stop?.transportLabel ?? "").trim();
  const id = String(stop?.id ?? "").trim() || randomUUID();
  return {
    value: {
      id,
      label,
      ...(transportToNext ? { transportToNext } : {}),
      ...(transportLabel ? { transportLabel } : {}),
    },
  };
}

function parseTemplateEntry(raw) {
  if (Array.isArray(raw)) {
    return { days: raw, segments: [], route: [], tripIncludes: "", tripExcludes: "", tripNotes: "" };
  }
  if (raw && typeof raw === "object") {
    return {
      days: Array.isArray(raw.days) ? raw.days : [],
      segments: Array.isArray(raw.segments) ? raw.segments : [],
      route: Array.isArray(raw.route) ? raw.route : [],
      tripIncludes: String(raw.tripIncludes ?? "").trim(),
      tripExcludes: String(raw.tripExcludes ?? "").trim(),
      tripNotes: String(raw.tripNotes ?? "").trim(),
    };
  }
  return { days: [], segments: [], route: [], tripIncludes: "", tripExcludes: "", tripNotes: "" };
}

export { parseTemplateEntry };
