import { getSiteConfig, setSiteConfig } from "../siteConfig.js";

/** Default PRD §4 pipeline (seed until Admin-Pipeline UI ships). */
export const DEFAULT_CRM_PIPELINE = {
  stages: [
    {
      id: "PRE_QUALIFIED",
      label: "Pre-qualified",
      statuses: ["Untouched", "Interested", "Attempting contact"],
    },
    {
      id: "QUALIFIED",
      label: "Qualified",
      statuses: [
        "Discovery",
        "Planning itinerary",
        "Quote sent",
        "Negotiating",
        "On hold",
        "Lost",
        "Not interested",
      ],
    },
    {
      id: "CUSTOMER",
      label: "Customer",
      statuses: ["Upcoming journey", "Booked"],
    },
  ],
};

const SITE_KEY = "crm_pipeline_config";

function normalizePipeline(raw) {
  if (!raw || typeof raw !== "object" || !Array.isArray(raw.stages)) {
    return DEFAULT_CRM_PIPELINE;
  }
  const stages = raw.stages
    .map((s) => ({
      id: String(s.id ?? "").trim(),
      label: String(s.label ?? s.id ?? "").trim(),
      statuses: Array.isArray(s.statuses)
        ? s.statuses.map((x) => String(x).trim()).filter(Boolean)
        : [],
    }))
    .filter((s) => s.id && s.statuses.length);
  return stages.length ? { stages } : DEFAULT_CRM_PIPELINE;
}

export async function getCrmPipelineConfig() {
  const stored = await getSiteConfig(SITE_KEY);
  return normalizePipeline(stored);
}

export async function setCrmPipelineConfig(pipeline) {
  const normalized = normalizePipeline(pipeline);
  await setSiteConfig(SITE_KEY, normalized);
  return normalized;
}

export function stageForStatus(pipeline, status) {
  const sub = String(status ?? "").trim();
  for (const stage of pipeline.stages) {
    if (stage.statuses.includes(sub)) return stage.id;
  }
  return "QUALIFIED";
}

export function allStatuses(pipeline = DEFAULT_CRM_PIPELINE) {
  return pipeline.stages.flatMap((s) =>
    s.statuses.map((status) => ({ stage: s.id, stageLabel: s.label, status })),
  );
}

export function boardColumnStatuses(pipeline = DEFAULT_CRM_PIPELINE) {
  const open = [];
  for (const stage of pipeline.stages) {
    for (const status of stage.statuses) {
      if (status === "Booked") continue;
      open.push({ stage: stage.id, status, stageLabel: stage.label });
    }
  }
  return open;
}