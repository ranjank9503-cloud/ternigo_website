export type LeadTier = "HOT_VIP" | "WARM" | "COLD_NURTURE" | string;

export const LEAD_TIER_LABELS: Record<string, string> = {
  HOT_VIP: "Hot VIP",
  WARM: "Warm",
  COLD_NURTURE: "Cold / nurture",
};

export const LEAD_COMBO_LABELS: Record<string, string> = {
  HOLY_TRINITY_VIP: "Holy trinity VIP",
  BUDGET_DESTINATION_MISMATCH: "Budget × destination mismatch",
  HIGH_CONVERSION_IMPULSE: "High conversion impulse",
  HIGH_AOV_GROUP: "High AOV group",
  STANDARD_ADDITIVE: "Standard",
};

export function leadTierBadgeClass(tier: string) {
  switch (tier) {
    case "HOT_VIP":
      return "bg-rose-100 text-rose-900";
    case "WARM":
      return "bg-amber-100 text-amber-900";
    case "COLD_NURTURE":
      return "bg-slate-100 text-slate-600";
    default:
      return "bg-slate-100 text-slate-500";
  }
}
