/**
 * OpenRouter — OpenAI-compatible chat API for admin tools & optional planner use.
 * Set OPENROUTER_API_KEY in backend/.env (never commit keys).
 */

const OPENROUTER_CHAT_URL = "https://openrouter.ai/api/v1/chat/completions";

export function openRouterConfigured() {
  const enabled = String(process.env.ITINERARY_IMPORT_LLM_ENABLED ?? "true").toLowerCase();
  if (enabled === "false" || enabled === "0") return false;
  return Boolean(String(process.env.OPENROUTER_API_KEY ?? "").trim());
}

function modelId(override) {
  const fromOpts = String(override ?? "").trim();
  if (fromOpts) return fromOpts;
  return String(process.env.OPENROUTER_MODEL ?? "z-ai/glm-5.3-flash").trim();
}

function reasoningForModel(model) {
  const m = String(model ?? "").toLowerCase();
  if (!m.includes("glm-5.3-flash") && !m.includes("glm-5.3")) return undefined;
  const effort = String(process.env.OPENROUTER_REASONING_EFFORT ?? "low").trim().toLowerCase();
  if (!["low", "high", "max"].includes(effort)) return { effort: "low" };
  return { effort };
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

/**
 * @param {{
 *   system: string;
 *   user: string;
 *   maxTokens?: number;
 *   temperature?: number;
 *   timeoutMs?: number;
 *   model?: string;
 * }} opts
 * @returns {Promise<{ ok: true, data: object } | { ok: false, code: string, message: string }>}
 */
async function postOpenRouterChat(body, { model, timeoutMs }) {
  const apiKey = String(process.env.OPENROUTER_API_KEY ?? "").trim();
  if (!apiKey) {
    return { ok: false, code: "not_configured", message: "OpenRouter API key is missing." };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let res;
  try {
    res = await fetch(OPENROUTER_CHAT_URL, {
      method: "POST",
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": String(process.env.PUBLIC_APP_URL ?? "https://ternigo.in").trim(),
        "X-Title": "Ternigo Admin",
      },
      body: JSON.stringify(body),
    });
  } catch (err) {
    if (err?.name === "AbortError") {
      console.error("openrouter timeout", model, `${timeoutMs}ms`);
      return {
        ok: false,
        code: "timeout",
        message: "The AI model took too long. Try again or use a shorter PDF.",
      };
    }
    console.error("openrouter fetch error", err?.message ?? err);
    return { ok: false, code: "network", message: "Could not reach OpenRouter." };
  } finally {
    clearTimeout(timer);
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    console.error("openrouter error", res.status, errText.slice(0, 400));
    return {
      ok: false,
      code: "upstream",
      message: `OpenRouter error (${res.status}). Check model name and API balance.`,
    };
  }

  const data = await res.json();
  const choice = data?.choices?.[0];
  const content = choice?.message?.content;
  const finishReason = choice?.finish_reason;
  const parsed = parseModelJson(content);
  if (!parsed || typeof parsed !== "object") {
    console.error("openrouter invalid json", {
      model,
      finishReason,
      contentHead: String(content ?? "").slice(0, 200),
    });
    if (finishReason === "length") {
      return {
        ok: false,
        code: "truncated",
        message:
          "The model ran out of output tokens (often due to GLM thinking). Retry or switch ITINERARY_IMPORT_MODEL.",
      };
    }
    return {
      ok: false,
      code: "invalid_json",
      message: "The model did not return valid itinerary JSON. Try again.",
    };
  }
  return { ok: true, data: parsed };
}

export async function openRouterChatJson(opts) {
  const model = modelId(opts.model);
  const maxTokens = opts.maxTokens ?? 12_000;
  const temperature = opts.temperature ?? 0.2;
  const timeoutMs = Number(opts.timeoutMs ?? process.env.OPENROUTER_TIMEOUT_MS ?? 240_000);

  return postOpenRouterChat(
    {
      model,
      temperature,
      max_tokens: maxTokens,
      response_format: { type: "json_object" },
      ...(reasoningForModel(model) ? { reasoning: reasoningForModel(model) } : {}),
      messages: [
        { role: "system", content: opts.system },
        { role: "user", content: opts.user },
      ],
    },
    { model, timeoutMs },
  );
}