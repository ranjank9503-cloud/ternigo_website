import {
  buildLeadScorePayloadFromDeal,
  calculateCombinatorialLeadScore,
} from "../leadScore.js";
import { getLeadScoreWeights } from "./crmLeadScoreConfig.js";
import { getTravellerById, patchTraveller } from "./travellers.js";

export function buildLeadScorePayloadFromTraveller(traveller) {
  return buildLeadScorePayloadFromDeal({
    destinationLabel: traveller.destinationLabel,
    departureDate: traveller.departureDate,
    travelers: traveller.travelersCount,
    travelStyle: "",
    requirements: {
      leadBudget: traveller.budgetBand,
      budget: traveller.budgetBand,
    },
    tripContext: {},
  });
}

export async function scoreTravellerRecord(traveller) {
  const weights = await getLeadScoreWeights();
  const payload = buildLeadScorePayloadFromTraveller(traveller);
  return calculateCombinatorialLeadScore(payload, weights);
}

export async function rescoreTravellerById(travellerId, actorId = "system") {
  const traveller = await getTravellerById(travellerId);
  if (!traveller) return { error: "Traveller not found.", status: 404 };
  const scored = await scoreTravellerRecord(traveller);
  const patched = await patchTraveller(
    travellerId,
    { score: scored.final_score, version: traveller.version },
    actorId,
  );
  return { traveller: patched.traveller, scored };
}

export async function rescoreAllTravellers(actorId = "system") {
  const { listTravellers } = await import("./travellers.js");
  const rows = await listTravellers({ limit: 5000 });
  let updated = 0;
  for (const t of rows) {
    const result = await rescoreTravellerById(t.id, actorId);
    if (!result.error) updated += 1;
  }
  return { updated };
}