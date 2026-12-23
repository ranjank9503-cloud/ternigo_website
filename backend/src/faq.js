import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import { getSiteConfig, setSiteConfig } from "./siteConfig.js";

const faqPath = join(dirname(fileURLToPath(import.meta.url)), "..", "data", "faq.json");

const SITE_CONFIG_KEY = "faq";

let cached;

function loadFaqFromFile() {
  try {
    return JSON.parse(readFileSync(faqPath, "utf8"));
  } catch {
    return { items: [] };
  }
}

function loadFaq() {
  if (!cached) {
    cached = loadFaqFromFile();
  }
  return cached;
}

export async function hydrateFaqCache() {
  const fromDb = await getSiteConfig(SITE_CONFIG_KEY);
  if (fromDb && typeof fromDb === "object" && Array.isArray(fromDb.items)) {
    cached = fromDb;
    return;
  }
  cached = loadFaqFromFile();
}

export function clearFaqCache() {
  cached = undefined;
}

function normalizeItem(raw, index) {
  const question = String(raw?.question ?? "").trim();
  const answer = String(raw?.answer ?? "").trim();
  const id = String(raw?.id ?? "").trim() || randomUUID();
  const published = raw?.published !== false;
  const sortOrder =
    typeof raw?.sortOrder === "number" && Number.isFinite(raw.sortOrder)
      ? raw.sortOrder
      : index;
  return { id, question, answer, published, sortOrder };
}

function sortItems(items) {
  return [...items].sort((a, b) => {
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    return a.question.localeCompare(b.question);
  });
}

export function getFaqDocument() {
  const data = loadFaq();
  const items = sortItems(
    (Array.isArray(data.items) ? data.items : []).map((item, i) => normalizeItem(item, i)),
  );
  return { items };
}

export function getFaqPublic() {
  const { items } = getFaqDocument();
  return {
    items: items
      .filter((item) => item.published && item.question && item.answer)
      .map(({ id, question, answer }) => ({ id, question, answer })),
  };
}

function validateItems(items) {
  if (!Array.isArray(items)) {
    return "Expected an array of FAQ items.";
  }
  for (let i = 0; i < items.length; i += 1) {
    const question = String(items[i]?.question ?? "").trim();
    const answer = String(items[i]?.answer ?? "").trim();
    if (!question && !answer) continue;
    if (!question) return `FAQ #${i + 1}: question is required when an answer is provided.`;
    if (!answer) return `FAQ #${i + 1}: answer is required.`;
  }
  return null;
}

export async function saveFaq(body) {
  const rawItems = Array.isArray(body?.items) ? body.items : [];
  const error = validateItems(rawItems);
  if (error) {
    return { error, status: 400 };
  }

  const items = sortItems(
    rawItems
      .map((item, i) => normalizeItem(item, i))
      .filter((item) => item.question && item.answer),
  ).map((item, i) => ({ ...item, sortOrder: i }));

  const document = { items };
  cached = document;

  try {
    writeFileSync(faqPath, `${JSON.stringify(document, null, 2)}\n`, "utf8");
  } catch (err) {
    console.warn("faq file write failed", err);
  }

  const persisted = await setSiteConfig(SITE_CONFIG_KEY, document);
  if (!persisted) {
    console.warn("faq: DATABASE_URL not set; saved to local file only.");
  }

  return { faq: document };
}