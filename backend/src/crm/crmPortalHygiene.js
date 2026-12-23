import { getPool } from "../db.js";
import { formatPortalOcrHint } from "./portalDocumentOcr.js";

const DEFAULT_RETENTION_DAYS = Number(process.env.CRM_PORTAL_DOC_RETENTION_DAYS) || 90;

export function maskStorageKey(key) {
  const s = String(key ?? "").trim();
  if (!s) return "";
  if (s.length <= 12) return "***";
  return `…${s.slice(-10)}`;
}

/** Staff-facing upload row — never expose full storage path in list APIs. */
export function mapPortalUploadForStaff(row) {
  if (!row) return null;
  const { storageKey, ...rest } = row;
  let displayFilename = rest.originalFilename ?? "";
  if (rest.documentType === "pan" && displayFilename.length > 6) {
    displayFilename = `PAN${"*".repeat(Math.min(8, displayFilename.length - 4))}${displayFilename.slice(-4)}`;
  }
  const ocrJson = rest.ocrJson ?? rest.ocr_json ?? {};
  return {
    ...rest,
    originalFilename: displayFilename,
    storageKeyMasked: maskStorageKey(storageKey),
    ocrStatus: rest.ocrStatus ?? rest.ocr_status ?? "",
    ocrHint: formatPortalOcrHint(ocrJson, rest.documentType),
  };
}

/**
 * Delete portal upload metadata rows older than retention (files on S3/local remain;
 * ops should lifecycle bucket separately).
 */
export async function pruneStalePortalUploads(now = new Date(), retentionDays = DEFAULT_RETENTION_DAYS) {
  const pool = getPool();
  if (!pool) return { ok: true, skipped: true, pruned: 0 };

  const cutoff = new Date(now.getTime() - retentionDays * 24 * 60 * 60 * 1000);
  const result = await pool.query(
    `DELETE FROM journey_portal_uploads
     WHERE status IN ('rejected', 'submitted')
       AND created_at < $1
     RETURNING id`,
    [cutoff.toISOString()],
  );

  return { ok: true, pruned: result.rowCount ?? result.rows.length, retentionDays };
}