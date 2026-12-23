#!/usr/bin/env node
/**
 * Remove broken / non-image media URLs from backend/data JSON and CSV seeds.
 *
 *   node scripts/prune-broken-media.mjs          # dry-run
 *   node scripts/prune-broken-media.mjs --write  # apply
 */
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const backendRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const dataDir = join(backendRoot, "data");
const write = process.argv.includes("--write");

const MEDIA_ARRAY_KEYS = new Set(["gallery", "heroImages", "heroimages"]);
const MEDIA_STRING_KEYS = new Set(["image", "imageUrl", "thumbnailImage"]);

function unsplashProbeUrl(value) {
  const trimmed = String(value).trim();
  if (/^photo-[a-z0-9-]+$/i.test(trimmed)) {
    return `https://images.unsplash.com/${trimmed}?auto=format&fit=crop&q=80&w=1200`;
  }
  return trimmed;
}

function photoIdFromUrl(url) {
  const m = String(url).match(/images\.unsplash\.com\/(photo-[a-z0-9-]+)/i);
  return m ? m[1] : null;
}

function collectUrls(obj, urls) {
  if (obj == null) return;
  if (typeof obj === "string") {
    const t = obj.trim();
    if (/^https?:\/\//i.test(t)) urls.add(t);
    else if (/^photo-[a-z0-9-]+$/i.test(t)) urls.add(unsplashProbeUrl(t));
    return;
  }
  if (Array.isArray(obj)) {
    for (const v of obj) collectUrls(v, urls);
    return;
  }
  if (typeof obj === "object") {
    for (const v of Object.values(obj)) collectUrls(v, urls);
  }
}

async function urlLoadsAsImage(url) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20000);
  try {
    const res = await fetch(url, {
      method: "GET",
      headers: { Range: "bytes=0-512" },
      signal: ctrl.signal,
      redirect: "follow",
    });
    const ct = (res.headers.get("content-type") || "").toLowerCase();
    if (/youtube\.com|youtu\.be/i.test(url)) return true;
    if (!res.ok && res.status !== 206) return false;
    if (ct.includes("text/html")) return false;
    return ct.startsWith("image/") || ct.includes("octet-stream");
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

function isBadRef(value, badUrls, badPhotoIds) {
  const trimmed = String(value).trim();
  if (!trimmed) return false;
  if (/^https?:\/\//i.test(trimmed)) {
    if (badUrls.has(trimmed)) return true;
    const id = photoIdFromUrl(trimmed);
    if (id && badPhotoIds.has(id)) return true;
    if (/youtube\.com|youtu\.be/i.test(trimmed)) return false;
    return false;
  }
  if (/^photo-[a-z0-9-]+$/i.test(trimmed)) {
    return badPhotoIds.has(trimmed);
  }
  if (trimmed.startsWith("ternigo-media/")) {
    return false;
  }
  return false;
}

function pruneNode(node, badUrls, badPhotoIds, stats) {
  if (node == null) return node;
  if (Array.isArray(node)) {
    const pruned = node
      .map((item) => pruneNode(item, badUrls, badPhotoIds, stats))
      .filter((item) => {
        if (typeof item === "string" && isBadRef(item, badUrls, badPhotoIds)) {
          stats.removed += 1;
          return false;
        }
        return true;
      });
    return pruned;
  }
  if (typeof node !== "object") return node;

  const out = { ...node };
  for (const [key, value] of Object.entries(out)) {
    if (MEDIA_ARRAY_KEYS.has(key) && Array.isArray(value)) {
      out[key] = pruneNode(value, badUrls, badPhotoIds, stats);
      if (out[key].length === 0) delete out[key];
      continue;
    }
    if (MEDIA_STRING_KEYS.has(key) && typeof value === "string") {
      if (isBadRef(value, badUrls, badPhotoIds)) {
        stats.removed += 1;
        delete out[key];
        continue;
      }
    }
    out[key] = pruneNode(value, badUrls, badPhotoIds, stats);
  }
  return out;
}

function pruneCsvLine(line, badUrls) {
  let out = line;
  let removed = 0;
  for (const url of badUrls) {
    if (!out.includes(url)) continue;
    const parts = out.split(url);
    out = parts.join("");
    removed += parts.length - 1;
  }
  return { line: out, removed };
}

async function main() {
  const jsonFiles = readdirSync(dataDir).filter((f) => f.endsWith(".json"));
  const docs = new Map();
  const allUrls = new Set();

  for (const file of jsonFiles) {
    const raw = readFileSync(join(dataDir, file), "utf8");
    const doc = JSON.parse(raw);
    docs.set(file, { raw, doc });
    collectUrls(doc, allUrls);
  }

  const badUrls = new Set();
  const list = [...allUrls];
  const concurrency = 10;
  let idx = 0;
  async function worker() {
    while (idx < list.length) {
      const i = idx++;
      const url = list[i];
      const ok = await urlLoadsAsImage(url);
      if (!ok) badUrls.add(url);
    }
  }
  await Promise.all(Array.from({ length: concurrency }, worker));

  const badPhotoIds = new Set();
  for (const url of badUrls) {
    const id = photoIdFromUrl(url);
    if (id) badPhotoIds.add(id);
  }

  console.log(`Checked ${list.length} unique URLs; ${badUrls.size} broken/non-image.`);

  const stats = { removed: 0 };
  for (const [file, { doc }] of docs) {
    const pruned = pruneNode(doc, badUrls, badPhotoIds, stats);
    const next = `${JSON.stringify(pruned, null, 2)}\n`;
    if (write) {
      writeFileSync(join(dataDir, file), next, "utf8");
    }
  }

  const csvFiles = readdirSync(dataDir).filter((f) => f.endsWith(".csv"));
  let csvRemoved = 0;
  for (const file of csvFiles) {
    const raw = readFileSync(join(dataDir, file), "utf8");
    const lines = raw.split("\n");
    const nextLines = lines.map((line) => {
      const { line: next, removed } = pruneCsvLine(line, badUrls);
      csvRemoved += removed;
      return next;
    });
    if (write) {
      writeFileSync(join(dataDir, file), nextLines.join("\n"), "utf8");
    }
  }

  console.log(
    write
      ? `Wrote JSON (${stats.removed} media refs removed) and CSV (${csvRemoved} URL occurrences stripped).`
      : `Dry run: would remove ${stats.removed} JSON media refs and ${csvRemoved} CSV URL occurrences. Pass --write to apply.`,
  );

  if (badUrls.size) {
    console.log("\nBroken URLs:");
    for (const u of [...badUrls].sort()) console.log(`  ${u}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
