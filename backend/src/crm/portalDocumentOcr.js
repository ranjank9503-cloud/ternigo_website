import { openRouterConfigured } from "../llm/openrouter.js";

const OPENROUTER_CHAT_URL = "https://openrouter.ai/api/v1/chat/completions";

function portalOcrEnabled() {
  const flag = String(process.env.CRM_PORTAL_OCR_ENABLED ?? "true").toLowerCase();
  return flag !== "false" && flag !== "0";
}

/**
 * P2 MVP — passport OCR hints for staff review (not auto-accept).
 * @returns {Promise<{ status: string, data?: object, warning?: string }>}
 */
export async function extractPortalDocumentOcr(documentType, file) {
  if (!portalOcrEnabled()) {
    return { status: "skipped", reason: "disabled" };
  }

  const docId = String(documentType ?? "").trim().toLowerCase();
  if (docId !== "passport" && docId !== "pan") {
    return { status: "skipped", reason: "doc_type" };
  }

  const buffer = file?.buffer;
  const mimeType = String(file?.mimetype ?? "application/octet-stream");
  if (!buffer?.length) {
    return { status: "skipped", reason: "empty" };
  }

  const hookUrl = String(process.env.CRM_PORTAL_OCR_URL ?? "").trim();
  if (hookUrl) {
    try {
      const res = await fetch(hookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          documentType: docId,
          mimeType,
          filename: file.originalname ?? "",
          contentBase64: Buffer.from(buffer).toString("base64"),
        }),
      });
      if (!res.ok) {
        const text = await res.text().catch(() => "");
        return { status: "failed", warning: `OCR hook ${res.status}: ${text.slice(0, 120)}` };
      }
      const data = await res.json().catch(() => null);
      return { status: "done", data: normalizeOcrPayload(data), source: "webhook" };
    } catch (err) {
      return {
        status: "failed",
        warning: err instanceof Error ? err.message : "OCR hook failed",
      };
    }
  }

  if (!openRouterConfigured() || !mimeType.startsWith("image/")) {
    return { status: "skipped", reason: "no_provider" };
  }

  const apiKey = String(process.env.OPENROUTER_API_KEY ?? "").trim();
  const model = String(process.env.CRM_PORTAL_OCR_MODEL ?? process.env.OPENROUTER_MODEL ?? "").trim();
  if (!model) {
    return { status: "skipped", reason: "no_model" };
  }

  const b64 = Buffer.from(buffer).toString("base64");
  const system =
    docId === "passport"
      ? "Extract passport fields from the image. Return JSON only: fullName, nationality, passportNumberLast4 (last 4 chars only), expiryDate (YYYY-MM-DD or null), monthsUntilExpiry (number or null), warnings (string array). If unreadable, warnings must explain."
      : "Extract PAN card holder name from the image. Return JSON only: fullName, panLast4 (last 4 chars only), warnings (string array).";

  try {
    const res = await fetch(OPENROUTER_CHAT_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": String(process.env.PUBLIC_APP_URL ?? "https://ternigo.in").trim(),
        "X-Title": "Ternigo CRM Portal OCR",
      },
      body: JSON.stringify({
        model,
        temperature: 0.1,
        max_tokens: 800,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: system },
          {
            role: "user",
            content: [
              { type: "text", text: `Document type: ${docId}. Extract fields for travel ops review.` },
              {
                type: "image_url",
                image_url: { url: `data:${mimeType};base64,${b64}` },
              },
            ],
          },
        ],
      }),
    });
    if (!res.ok) {
      return { status: "failed", warning: `OpenRouter ${res.status}` };
    }
    const payload = await res.json();
    const content = payload?.choices?.[0]?.message?.content;
    let parsed = null;
    try {
      parsed = JSON.parse(String(content ?? "").trim());
    } catch {
      const match = String(content ?? "").match(/\{[\s\S]*\}/);
      if (match) parsed = JSON.parse(match[0]);
    }
    if (!parsed || typeof parsed !== "object") {
      return { status: "failed", warning: "Could not parse OCR JSON" };
    }
    return { status: "done", data: normalizeOcrPayload(parsed), source: "openrouter" };
  } catch (err) {
    return {
      status: "failed",
      warning: err instanceof Error ? err.message : "OCR failed",
    };
  }
}

function normalizeOcrPayload(raw) {
  if (!raw || typeof raw !== "object") return {};
  const warnings = Array.isArray(raw.warnings)
    ? raw.warnings.map((w) => String(w)).filter(Boolean).slice(0, 6)
    : [];
  return {
    fullName: raw.fullName != null ? String(raw.fullName).slice(0, 120) : "",
    nationality: raw.nationality != null ? String(raw.nationality).slice(0, 80) : "",
    passportNumberLast4:
      raw.passportNumberLast4 != null ? String(raw.passportNumberLast4).slice(-4) : "",
    panLast4: raw.panLast4 != null ? String(raw.panLast4).slice(-4) : "",
    expiryDate: raw.expiryDate != null ? String(raw.expiryDate).slice(0, 10) : "",
    monthsUntilExpiry:
      raw.monthsUntilExpiry != null && !Number.isNaN(Number(raw.monthsUntilExpiry))
        ? Number(raw.monthsUntilExpiry)
        : null,
    warnings,
    capturedAt: new Date().toISOString(),
  };
}

/** Staff-safe one-liner for L3 upload list. */
export function formatPortalOcrHint(ocrJson, documentType) {
  if (!ocrJson || typeof ocrJson !== "object") return "";
  const doc = String(documentType ?? "").toLowerCase();
  const parts = [];
  if (ocrJson.fullName) parts.push(ocrJson.fullName);
  if (doc === "passport" && ocrJson.expiryDate) {
    parts.push(`exp ${ocrJson.expiryDate}`);
    if (ocrJson.monthsUntilExpiry != null && ocrJson.monthsUntilExpiry < 6) {
      parts.push("⚠ <6 months validity");
    }
  }
  if (doc === "passport" && ocrJson.passportNumberLast4) {
    parts.push(`···${ocrJson.passportNumberLast4}`);
  }
  if (doc === "pan" && ocrJson.panLast4) {
    parts.push(`PAN···${ocrJson.panLast4}`);
  }
  const warn = Array.isArray(ocrJson.warnings) ? ocrJson.warnings[0] : "";
  if (warn) parts.push(warn);
  return parts.join(" · ");
}