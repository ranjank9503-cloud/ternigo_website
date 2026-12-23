/**
 * Groq (OpenAI-compatible) for AI-first trip planner.
 * Set GROQ_API_KEY in backend/.env — never commit keys.
 */

const GROQ_CHAT_URL = "https://api.groq.com/openai/v1/chat/completions";

export function plannerLlmConfigured() {
  const enabled = String(process.env.PLANNER_LLM_ENABLED ?? "true").toLowerCase();
  if (enabled === "false" || enabled === "0") return false;
  return Boolean(String(process.env.GROQ_API_KEY ?? "").trim());
}

function modelId() {
  return String(process.env.PLANNER_LLM_MODEL ?? "llama-3.3-70b-versatile").trim();
}

function fallbackModelId() {
  return String(process.env.PLANNER_LLM_FALLBACK_MODEL ?? "llama-3.1-8b-instant").trim();
}

function parseModelJson(content) {
  const trimmed = String(content ?? "").trim();
  if (!trimmed) return null;
  try {
    return JSON.parse(trimmed);
  } catch {
    const match = trimmed.match(/\{[\s\S]*\}/);
    if (!match) return null;
    try {
      return JSON.parse(match[0]);
    } catch {
      return null;
    }
  }
}

async function chatJsonOnce({ apiKey, model, system, user, maxTokens }) {
  let res;
  try {
    res = await fetch(GROQ_CHAT_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      temperature: 0.35,
      max_tokens: maxTokens,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
    });
  } catch (err) {
    console.error("planner llm fetch error", model, err?.message ?? err);
    return null;
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    console.error("planner llm error", model, res.status, errText.slice(0, 300));
    return null;
  }

  const data = await res.json();
  const content = data?.choices?.[0]?.message?.content;
  const parsed = parseModelJson(content);
  if (!parsed) {
    console.error("planner llm invalid json", model, String(content ?? "").slice(0, 120));
  }
  return parsed;
}

async function chatJson({ system, user, maxTokens = 768 }) {
  const apiKey = String(process.env.GROQ_API_KEY ?? "").trim();
  if (!apiKey) return null;

  const models = [modelId(), fallbackModelId()].filter(
    (m, i, arr) => m && arr.indexOf(m) === i,
  );

  for (const model of models) {
    const parsed = await chatJsonOnce({ apiKey, model, system, user, maxTokens });
    if (parsed && typeof parsed === "object") return parsed;
  }
  return null;
}

/**
 * AI planner brain: pick catalog slug or ask one question.
 */
export async function runAiPlannerDecision({ slots, message, answer, catalog }) {
  const slugs = catalog.map((c) => c.slug).join(", ");

  const system = `You are Ternigo's AI trip planner for Indian travellers.
You may ONLY plan trips using packages from CATALOG. Each package has a "slug" — you must use that exact slug as packageSlug.

CATALOG slugs: ${slugs}

Behavior:
- Understand natural language (beach party, friends, honeymoon, nightlife, family, budget, etc.).
- If the user names a destination that exists in CATALOG (e.g. Goa -> slug "goa", Vietnam -> "vietnam"), and intent is clear enough, use action "plan" with that slug.
- "Friends" / group trip: default travelers to 4 unless a number is given.
- Couple / wife / husband: travelers 2.
- If duration not stated, use typicalDays from catalog for that slug.
- action "plan": return packageSlug, dayCount, travelers, and a short friendly assistantMessage.
- action "ask": only when you truly cannot pick a slug — one question, 2-6 options. For destination picks, option "value" must be a catalog slug.
- Never invent slugs. Never plan destinations outside CATALOG.
- Do not mention OpenAI, Groq, or "AI model".

Return JSON only:
{
  "action": "plan" | "ask",
  "assistantMessage": string,
  "packageSlug": string (required if action is plan),
  "dayCount": number,
  "travelers": number,
  "travelStyle": string (optional),
  "budgetBand": string (optional),
  "month": string (optional),
  "question": { "prompt": string, "options": [{"value": string, "label": string, "description": string?}] }
}`;

  const user = JSON.stringify({
    catalog,
    currentSlots: slots ?? {},
    userMessage: message ?? null,
    chipAnswer: answer ?? null,
  });

  const result = await chatJson({ system, user, maxTokens: 700 });
  if (!result || typeof result !== "object") return null;
  return result;
}
