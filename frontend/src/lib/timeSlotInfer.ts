import type { ItineraryTimeSlot } from "@/lib/api";

/** Map free-text time labels (admin / library) to structured slots for ordering & icons. */
export function inferTimeSlotFromLabel(label: string): ItineraryTimeSlot | undefined {
  const t = label.trim().toLowerCase();
  if (!t) return undefined;
  if (t.includes("full") && t.includes("day")) return "full_day";
  if (t === "day" || t === "all day") return "full_day";
  if (t.includes("morning") && t.includes("evening")) return "morning_to_evening";
  if (t.includes("morning") && (t.includes("noon") || t.includes("afternoon")))
    return "morning_to_noon";
  if ((t.includes("noon") || t.includes("afternoon")) && t.includes("evening"))
    return "noon_to_evening";
  if (t.includes("sunset") || t.includes("evening") || t.includes("night")) return "evening";
  if (t.includes("afternoon") || t.includes("noon")) return "noon";
  if (t.includes("morning")) return "morning";
  return undefined;
}
