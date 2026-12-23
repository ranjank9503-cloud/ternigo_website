import type { ItineraryDay, ItineraryResponse, ItineraryRouteStop, ItinerarySegment } from "@/lib/api";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

export type PlannerMapPin = {
  lat: number;
  lng: number;
  zoom?: number;
  label?: string;
};

export type PlannerSlots = {
  packageSlug?: string;
  destinationSlug?: string;
  dayCount?: number;
  durationLabel?: string;
  travelStyle?: string;
  startDate?: string;
  initialMessage?: string;
  vibeId?: string;
  originCity?: string;
  travelers?: number;
  budgetBand?: string;
  month?: string;
};

export type PlannerQuestionOption = {
  value: string;
  label: string;
  description?: string;
};

export type PlannerQuestion = {
  id: string;
  type: "single_choice";
  prompt: string;
  options: PlannerQuestionOption[];
};

export type PlannerCandidate = {
  packageSlug: string;
  destinationSlug: string;
  title: string;
  inquiryName?: string;
  region?: string;
  highlights?: string;
  image?: string;
  alt?: string;
  packagePrice?: number;
  priceCurrency?: string;
  itineraryDayCount?: number;
  themes?: string[];
  score: number;
  reasons: string[];
  mapPin?: PlannerMapPin;
};

export type PlannerPhase =
  | "intake"
  | "vibe"
  | "who"
  | "when"
  | "budget"
  | "shortlist"
  | "clarify"
  | "plan";

export type PlannerPackageSummary = {
  slug: string;
  title: string;
  inquiryName?: string;
  destinationSlug: string;
  packagePrice?: number;
  priceCurrency?: string;
};

export type PlannerPlan = ItineraryResponse & {
  packageSlug: string;
};

export type PlannerTurnResponse = {
  slots: PlannerSlots;
  assistantMessage: string;
  phase: PlannerPhase;
  question?: PlannerQuestion;
  candidates?: PlannerCandidate[];
  mapCandidates?: PlannerCandidate[];
  highlightedPackageSlug?: string;
  package?: PlannerPackageSummary;
  plan?: PlannerPlan;
};

export type PlannerTurnRequest = {
  slots?: PlannerSlots;
  message?: string;
  answer?: { questionId: string; value: string };
};

export function slotsCanCompose(slots: PlannerSlots, dayCountFallback?: number) {
  const dayCount = slots.dayCount ?? dayCountFallback;
  return Boolean(slots.packageSlug && dayCount && slots.travelers);
}

export async function postPlannerCompose(slots: PlannerSlots): Promise<PlannerPlan> {
  const res = await fetch(`${API_BASE}/api/planner/compose`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ slots }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(typeof data.error === "string" ? data.error : "Could not build itinerary.");
  }
  return data as PlannerPlan;
}

export async function postPlannerTurn(body: PlannerTurnRequest): Promise<PlannerTurnResponse> {
  const res = await fetch(`${API_BASE}/api/planner/turn`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(typeof data.error === "string" ? data.error : "Planner request failed.");
  }
  return data as PlannerTurnResponse;
}

export type PlannerBootstrap = {
  durations: string[];
  travelStyles: string[];
  vibes: { id: string; label: string }[];
  budgetBands: { id: string; label: string }[];
  travelerOptions: { value: string; label: string }[];
};

export async function fetchPlannerBootstrap(): Promise<PlannerBootstrap> {
  const res = await fetch(`${API_BASE}/api/planner/bootstrap`, { next: { revalidate: 300 } });
  if (!res.ok) throw new Error("Could not load planner options.");
  return res.json() as Promise<PlannerBootstrap>;
}
