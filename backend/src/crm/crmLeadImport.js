import * as XLSX from "xlsx";
import { createManualDeal } from "../deals.js";

/** Keys accepted by createManualDeal — admin maps spreadsheet columns to these. */
export const LEAD_IMPORT_FIELDS = [
  { key: "contactName", label: "Full name", required: true, hint: "Traveller / lead name" },
  { key: "contactPhone", label: "Mobile / phone", required: true, hint: "10+ digits; country code optional" },
  { key: "contactEmail", label: "Email", required: false, hint: "Optional" },
  { key: "destinationLabel", label: "Destination", required: false, hint: "e.g. Bali" },
  { key: "manualSource", label: "Source", required: false, hint: "website, phone, whatsapp, …" },
  { key: "travelStyle", label: "Trip style", required: false, hint: "Honeymoon, Leisure, …" },
  { key: "duration", label: "Duration", required: false, hint: "e.g. 5 - 7 Days" },
  { key: "travelers", label: "Travellers count", required: false, hint: "Total pax" },
  { key: "adults", label: "Adults", required: false, hint: "Combined with children if count empty" },
  { key: "children", label: "Children", required: false, hint: "Optional" },
  { key: "departureDate", label: "Departure date", required: false, hint: "YYYY-MM-DD or spreadsheet date" },
  { key: "travelMonth", label: "Travel month", required: false, hint: "YYYY-MM or March 2027" },
  { key: "budget", label: "Budget (notes)", required: false, hint: "Appended to lead notes" },
  { key: "notes", label: "Notes", required: false, hint: "Free text" },
  { key: "packageSlug", label: "Package slug", required: false, hint: "Catalog package slug" },
  { key: "assignedTo", label: "Assign to (username)", required: false, hint: "CRM agent username" },
  { key: "appliedReferralCode", label: "Referral code", required: false, hint: "Referrer code" },
  { key: "whatsappOnNumber", label: "WhatsApp on number", required: false, hint: "yes / no / true / false" },
];

const FIELD_ALIASES = {
  contactName: ["name", "full name", "fullname", "customer name", "lead name", "contact name", "traveller"],
  contactPhone: ["phone", "mobile", "contact phone", "cell", "whatsapp", "phone number", "mobile number"],
  contactEmail: ["email", "e-mail", "mail", "work email"],
  destinationLabel: ["destination", "dest", "place", "trip destination", "where"],
  manualSource: ["source", "lead source", "channel", "how did"],
  travelStyle: ["style", "trip style", "travel style", "theme"],
  duration: ["duration", "nights", "days", "trip length"],
  travelers: ["travelers", "travellers", "pax", "guests", "people", "group size"],
  adults: ["adults", "adult"],
  children: ["children", "kids", "child"],
  departureDate: ["departure", "departure date", "travel date", "start date", "date"],
  travelMonth: ["travel month", "month", "when"],
  budget: ["budget", "budget per person", "spend"],
  notes: ["notes", "comment", "remarks", "internal notes"],
  packageSlug: ["package", "package slug", "slug"],
  assignedTo: ["assign", "assigned to", "agent", "owner", "travel expert"],
  appliedReferralCode: ["referral", "referral code", "ref code"],
  whatsappOnNumber: ["whatsapp on number", "on whatsapp", "whatsapp"],
};

const MAX_IMPORT_ROWS = 500;

function normalizeHeader(h) {
  return String(h ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

export function suggestLeadImportMapping(columns) {
  const mapping = {};
  const used = new Set();
  const normCols = columns.map((c) => ({ raw: c, norm: normalizeHeader(c) }));

  for (const field of LEAD_IMPORT_FIELDS) {
    const aliases = [normalizeHeader(field.label), field.key, ...(FIELD_ALIASES[field.key] ?? [])];
    let match = null;
    for (const col of normCols) {
      if (used.has(col.raw)) continue;
      if (aliases.includes(col.norm)) {
        match = col.raw;
        break;
      }
      if (aliases.some((a) => col.norm.includes(a) || a.includes(col.norm))) {
        match = col.raw;
        break;
      }
    }
    if (match) {
      mapping[field.key] = match;
      used.add(match);
    }
  }
  return mapping;
}

function parseWorkbookBuffer(buffer, filename = "") {
  const name = filename.toLowerCase();
  const bookType = name.endsWith(".csv") ? "csv" : undefined;
  const wb = XLSX.read(buffer, { type: "buffer", cellDates: true, raw: false, ...(bookType ? { bookType } : {}) });
  const sheetName = wb.SheetNames[0];
  if (!sheetName) return { error: "No sheet found in file.", status: 400 };
  const sheet = wb.Sheets[sheetName];
  const table = XLSX.utils.sheet_to_json(sheet, { defval: "", raw: false });
  if (!Array.isArray(table) || table.length === 0) {
    return { error: "Sheet is empty.", status: 400 };
  }
  const columns = Object.keys(table[0] ?? {}).filter((k) => String(k).trim());
  if (columns.length === 0) return { error: "No column headers found.", status: 400 };
  const rows = table.slice(0, MAX_IMPORT_ROWS).map((row) => {
    const out = {};
    for (const col of columns) {
      out[col] = row[col] != null ? String(row[col]).trim() : "";
    }
    return out;
  });
  return {
    columns,
    rows,
    totalRows: table.length,
    truncated: table.length > MAX_IMPORT_ROWS,
  };
}

export function parseLeadSpreadsheetBuffer(buffer, filename = "") {
  if (!buffer?.length) return { error: "Empty file.", status: 400 };
  try {
    const parsed = parseWorkbookBuffer(buffer, filename);
    if (parsed.error) return parsed;
    return {
      ...parsed,
      suggestedMapping: suggestLeadImportMapping(parsed.columns),
      fields: LEAD_IMPORT_FIELDS,
    };
  } catch (err) {
    console.error("lead import parse error", err);
    return { error: "Could not read spreadsheet. Use .xlsx, .xls, or .csv.", status: 400 };
  }
}

export function extractGoogleSheetExportUrl(input) {
  const raw = String(input ?? "").trim();
  if (!raw) return { error: "Google Sheet URL is required.", status: 400 };
  let url;
  try {
    url = new URL(raw);
  } catch {
    return { error: "Invalid URL.", status: 400 };
  }
  if (!url.hostname.includes("docs.google.com")) {
    return { error: "URL must be a Google Sheets link (docs.google.com).", status: 400 };
  }
  const m = url.pathname.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (!m) return { error: "Could not find spreadsheet ID in URL.", status: 400 };
  const id = m[1];
  let gid = "0";
  const hashGid = url.hash.match(/gid=(\d+)/);
  const paramGid = url.searchParams.get("gid");
  if (hashGid) gid = hashGid[1];
  else if (paramGid) gid = paramGid;
  return {
    exportUrl: `https://docs.google.com/spreadsheets/d/${id}/export?format=csv&gid=${gid}`,
  };
}

export async function fetchGoogleSheetCsv(googleSheetUrl) {
  const extracted = extractGoogleSheetExportUrl(googleSheetUrl);
  if (extracted.error) return extracted;
  const res = await fetch(extracted.exportUrl, {
    headers: { "User-Agent": "Ternigo-CRM-Lead-Import/1.0" },
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) {
    return {
      error:
        "Could not download sheet. Publish it (Anyone with the link can view) or use File → Download → CSV.",
      status: 400,
    };
  }
  const text = await res.text();
  const buffer = Buffer.from(text, "utf8");
  return parseLeadSpreadsheetBuffer(buffer, "google-sheet.csv");
}

function cellValue(row, columnName) {
  if (!columnName) return "";
  const v = row[columnName];
  return v != null ? String(v).trim() : "";
}

function parseTruthy(v) {
  const s = String(v ?? "").trim().toLowerCase();
  return ["1", "yes", "y", "true", "on"].includes(s);
}

function parseMonthToDeparture(val) {
  const s = String(val ?? "").trim();
  if (!s) return undefined;
  if (/^\d{4}-\d{2}$/.test(s)) return `${s}-01`;
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const d = new Date(s);
  if (!Number.isNaN(d.getTime())) return d.toISOString().slice(0, 10);
  return undefined;
}

function normalizePhone(raw, defaultCountry = "91") {
  const digits = String(raw ?? "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length > 10 && digits.startsWith(defaultCountry)) return `+${digits}`;
  if (digits.length === 10) return `+${defaultCountry}${digits}`;
  if (digits.startsWith("0") && digits.length === 11) return `+${defaultCountry}${digits.slice(1)}`;
  return digits.startsWith("+") ? digits : `+${digits}`;
}

/** @param {Record<string, string>} row @param {Record<string, string>} mapping */
export function mapRowToLeadBody(row, mapping, defaults = {}) {
  const get = (key) => cellValue(row, mapping[key]);
  const contactName = get("contactName") || defaults.contactName || "";
  const contactPhone = normalizePhone(
    get("contactPhone") || defaults.contactPhone,
    String(defaults.phoneCountryCode ?? "91").replace(/\D/g, "") || "91",
  );
  const contactEmail = get("contactEmail") || defaults.contactEmail || "";

  const adults = Number(get("adults")) || 0;
  const children = Number(get("children")) || 0;
  let travelers = Number(get("travelers"));
  if (!Number.isFinite(travelers) || travelers < 1) {
    travelers = adults + children > 0 ? adults + children : undefined;
  }

  const noteParts = [];
  const budget = get("budget");
  if (budget) noteParts.push(`Budget: ${budget}`);
  const notes = get("notes");
  if (notes) noteParts.push(notes);
  if (parseTruthy(get("whatsappOnNumber"))) noteParts.push("WhatsApp on this number: yes");

  let departureDate = parseMonthToDeparture(get("departureDate"));
  if (!departureDate) departureDate = parseMonthToDeparture(get("travelMonth"));

  return {
    contactName,
    contactPhone,
    contactEmail,
    destinationLabel: get("destinationLabel") || defaults.destinationLabel || "",
    manualSource: (get("manualSource") || defaults.manualSource || "phone").toLowerCase().replace(/\s+/g, "_"),
    travelStyle: get("travelStyle") || defaults.travelStyle || undefined,
    duration: get("duration") || defaults.duration || undefined,
    travelers,
    departureDate,
    packageSlug: get("packageSlug") || undefined,
    assignedTo: get("assignedTo") || defaults.assignedTo || undefined,
    appliedReferralCode: get("appliedReferralCode") || undefined,
    notes: noteParts.length ? noteParts.join(" · ") : undefined,
    tripContext:
      adults || children
        ? { adults: adults || undefined, children: children || undefined }
        : undefined,
  };
}

function rowLooksEmpty(row, mapping) {
  const name = cellValue(row, mapping.contactName);
  const phone = cellValue(row, mapping.contactPhone);
  return !name && !phone;
}

/**
 * @param {object} opts
 * @param {Record<string, string>[]} opts.rows
 * @param {Record<string, string>} opts.mapping
 * @param {object} opts.defaults
 * @param {'skip'|'create'} opts.duplicatePolicy
 */
export async function runLeadImport({ rows, mapping, defaults = {}, duplicatePolicy = "skip" }) {
  if (!mapping?.contactName || !mapping?.contactPhone) {
    return { error: "Mapping must include Full name and Mobile columns.", status: 400 };
  }
  if (!Array.isArray(rows) || rows.length === 0) {
    return { error: "No rows to import.", status: 400 };
  }
  if (rows.length > MAX_IMPORT_ROWS) {
    return { error: `Maximum ${MAX_IMPORT_ROWS} rows per import.`, status: 400 };
  }

  const results = [];
  let created = 0;
  let skipped = 0;
  let failed = 0;

  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i];
    if (rowLooksEmpty(row, mapping)) {
      skipped += 1;
      results.push({ row: i + 1, status: "skipped", reason: "empty" });
      continue;
    }

    const body = mapRowToLeadBody(row, mapping, defaults);
    if (!body.contactName) {
      failed += 1;
      results.push({ row: i + 1, status: "failed", error: "Missing name" });
      continue;
    }
    if (!body.contactPhone) {
      failed += 1;
      results.push({ row: i + 1, status: "failed", error: "Missing or invalid phone" });
      continue;
    }

    const result = await createManualDeal({
      ...body,
      confirmDuplicate: duplicatePolicy === "create",
    });

    if (result.error) {
      if (result.status === 409 && duplicatePolicy === "skip") {
        skipped += 1;
        results.push({ row: i + 1, status: "skipped", reason: "duplicate" });
        continue;
      }
      failed += 1;
      results.push({ row: i + 1, status: "failed", error: result.error });
      continue;
    }

    created += 1;
    results.push({
      row: i + 1,
      status: "created",
      dealId: result.dealId,
    });
  }

  return {
    summary: { total: rows.length, created, skipped, failed },
    results,
  };
}