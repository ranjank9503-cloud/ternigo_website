import { normalizePrice } from "./itineraryMeta.js";

const EXECUTION_TYPES = new Set(["private", "shared", "self_guided"]);

const CANCELLATION_POLICIES = new Set([
  "fully_refundable_24h",
  "non_refundable",
  "weather_dependent",
]);

const TRANSFER_MODES = new Set(["hotel_pickup", "meet_at_checkpoint", "not_included"]);

function normalizeStringArray(value) {
  if (!Array.isArray(value)) return undefined;
  const items = value.map((v) => String(v ?? "").trim()).filter(Boolean);
  return items.length ? items : undefined;
}

function normalizeExecutionType(value) {
  const type = String(value ?? "").trim().toLowerCase();
  return EXECUTION_TYPES.has(type) ? type : undefined;
}

function normalizeCancellationPolicy(value) {
  const policy = String(value ?? "").trim().toLowerCase();
  return CANCELLATION_POLICIES.has(policy) ? policy : undefined;
}

function normalizeTransferMode(value) {
  const mode = String(value ?? "").trim().toLowerCase();
  return TRANSFER_MODES.has(mode) ? mode : undefined;
}

function normalizeOperatingTime(raw) {
  if (!raw || typeof raw !== "object") return undefined;
  const startTime = String(raw.startTime ?? raw.start_time ?? "").trim();
  const endTime = String(raw.endTime ?? raw.end_time ?? "").trim();
  if (!startTime && !endTime) return undefined;
  return {
    ...(startTime ? { startTime } : {}),
    ...(endTime ? { endTime } : {}),
  };
}

function normalizeChildPricing(raw) {
  if (!raw || typeof raw !== "object") return undefined;
  const childPrice = normalizePrice(raw.childPrice ?? raw.child_price);
  const childMaxAgeRaw = raw.childMaxAge ?? raw.child_max_age;
  let childMaxAge;
  if (childMaxAgeRaw !== undefined && childMaxAgeRaw !== null && childMaxAgeRaw !== "") {
    const n = Number.parseInt(String(childMaxAgeRaw), 10);
    if (Number.isFinite(n) && n >= 0) childMaxAge = n;
  }
  const infantFree = raw.infantFree === true || raw.infant_free === true;
  if (childPrice === undefined && childMaxAge === undefined && !infantFree) return undefined;
  return {
    ...(childPrice !== undefined ? { childPrice } : {}),
    ...(childMaxAge !== undefined ? { childMaxAge } : {}),
    ...(infantFree ? { infantFree: true } : {}),
  };
}

function normalizeCheckpoint(raw) {
  if (!raw || typeof raw !== "object") return undefined;
  const label = String(raw.label ?? "").trim();
  const lat = Number(raw.lat);
  const lng = Number(raw.lng);
  const hasCoords = Number.isFinite(lat) && Number.isFinite(lng);
  if (!label && !hasCoords) return undefined;
  return {
    ...(label ? { label } : {}),
    ...(hasCoords ? { lat, lng } : {}),
  };
}

function normalizeTransferDetails(raw) {
  if (!raw || typeof raw !== "object") return undefined;
  const mode = normalizeTransferMode(raw.mode);
  if (!mode) return undefined;
  const checkpoint = normalizeCheckpoint(raw.checkpoint);
  return {
    mode,
    ...(checkpoint ? { checkpoint } : {}),
  };
}

function normalizeAgeRestrictions(raw) {
  if (!raw || typeof raw !== "object") return undefined;
  const minAgeRaw = raw.minAge ?? raw.min_age;
  let minAge;
  if (minAgeRaw !== undefined && minAgeRaw !== null && minAgeRaw !== "") {
    const n = Number.parseInt(String(minAgeRaw), 10);
    if (Number.isFinite(n) && n >= 0) minAge = n;
  }
  const healthWarning = String(raw.healthWarning ?? raw.health_warning ?? "").trim();
  if (minAge === undefined && !healthWarning) return undefined;
  return {
    ...(minAge !== undefined ? { minAge } : {}),
    ...(healthWarning ? { healthWarning } : {}),
  };
}

function slugifyActivityName(name) {
  return String(name ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** @param {unknown} raw @param {{ name?: string }} [ctx] */
export function normalizeActivityLibraryDetails(raw, ctx = {}) {
  if (!raw || typeof raw !== "object") return undefined;

  const slug =
    String(raw.slug ?? "").trim() ||
    (ctx.name ? slugifyActivityName(ctx.name) : "");
  const destinationSlug = String(raw.destinationSlug ?? raw.destination_id ?? "").trim();
  const categoryTags = normalizeStringArray(raw.categoryTags ?? raw.category_tags);
  const executionType = normalizeExecutionType(raw.executionType ?? raw.execution_type);
  const duration = String(raw.duration ?? "").trim();
  const operatingTime = normalizeOperatingTime(raw.operatingTime ?? raw.operating_time);
  const adultPrice = normalizePrice(raw.adultPrice ?? raw.adult_price);
  const childPricing = normalizeChildPricing(raw.childPricing ?? raw.child_pricing);
  const inclusions = normalizeStringArray(raw.inclusions);
  const exclusions = normalizeStringArray(raw.exclusions);
  const transferDetails = normalizeTransferDetails(
    raw.transferDetails ?? raw.transfer_details,
  );
  const whatToBring = normalizeStringArray(raw.whatToBring ?? raw.what_to_bring);
  const ageRestrictions = normalizeAgeRestrictions(
    raw.ageRestrictions ?? raw.age_health_restrictions,
  );
  const cancellationPolicy = normalizeCancellationPolicy(
    raw.cancellationPolicy ?? raw.cancellation_policy,
  );

  const out = {};
  if (slug) out.slug = slug;
  if (destinationSlug) out.destinationSlug = destinationSlug;
  if (categoryTags) out.categoryTags = categoryTags;
  if (executionType) out.executionType = executionType;
  if (duration) out.duration = duration;
  if (operatingTime) out.operatingTime = operatingTime;
  if (adultPrice !== undefined) out.adultPrice = adultPrice;
  if (childPricing) out.childPricing = childPricing;
  if (inclusions) out.inclusions = inclusions;
  if (exclusions) out.exclusions = exclusions;
  if (transferDetails) out.transferDetails = transferDetails;
  if (whatToBring) out.whatToBring = whatToBring;
  if (ageRestrictions) out.ageRestrictions = ageRestrictions;
  if (cancellationPolicy) out.cancellationPolicy = cancellationPolicy;

  return Object.keys(out).length ? out : undefined;
}
