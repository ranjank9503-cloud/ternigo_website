export type LeadAttribution = {
  channel?: string;
  manualSource?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmContent?: string;
  utmTerm?: string;
  landingPath?: string;
  referrer?: string;
  capturedAt?: string;
};

export const LEAD_CHANNEL_OPTIONS = [
  { value: "", label: "All sources" },
  { value: "homepage", label: "Homepage enquiry" },
  { value: "planner", label: "AI planner" },
  { value: "booking", label: "Package booking" },
  { value: "manual", label: "Manual (CRM)" },
];

export function inferLeadChannel(deal: {
  sourceType?: string;
  tripContext?: { source?: string };
  attribution?: LeadAttribution;
}): string {
  if (deal.attribution?.channel) return deal.attribution.channel;
  const st = String(deal.sourceType ?? "").toLowerCase();
  const tripSource = String(deal.tripContext?.source ?? "").toLowerCase();
  if (st === "manual") return "manual";
  if (st === "booking") return "booking";
  if (tripSource === "planner") return "planner";
  if (st === "inquiry") return "homepage";
  return "";
}

export function leadChannelLabel(channel: string, manualSource?: string): string {
  switch (channel) {
    case "homepage":
      return "Homepage enquiry";
    case "planner":
      return "AI planner";
    case "booking":
      return "Package booking";
    case "manual":
      if (manualSource === "phone") return "Manual · Phone";
      if (manualSource === "whatsapp") return "Manual · WhatsApp";
      if (manualSource === "instagram") return "Manual · Instagram";
      if (manualSource === "partner") return "Manual · Partner";
      if (manualSource === "walk_in") return "Manual · Walk-in";
      if (manualSource === "email") return "Manual · Email";
      return "Manual · CRM";
    default:
      return channel || "Unknown";
  }
}

export function resolveLeadAttribution(deal: {
  sourceType?: string;
  tripContext?: { source?: string };
  attribution?: LeadAttribution;
  createdAt?: string;
}): LeadAttribution {
  if (deal.attribution?.channel) return deal.attribution;
  const channel = inferLeadChannel(deal);
  return channel ? { channel, capturedAt: deal.createdAt } : {};
}

export function attributionDetailRows(attr: LeadAttribution): { label: string; value: string }[] {
  const rows: { label: string; value: string }[] = [];
  if (attr.channel) {
    rows.push({
      label: "Source",
      value: leadChannelLabel(attr.channel, attr.manualSource),
    });
  }
  if (attr.utmSource) rows.push({ label: "UTM source", value: attr.utmSource });
  if (attr.utmMedium) rows.push({ label: "UTM medium", value: attr.utmMedium });
  if (attr.utmCampaign) rows.push({ label: "UTM campaign", value: attr.utmCampaign });
  if (attr.utmContent) rows.push({ label: "UTM content", value: attr.utmContent });
  if (attr.utmTerm) rows.push({ label: "UTM term", value: attr.utmTerm });
  if (attr.landingPath) rows.push({ label: "Landing page", value: attr.landingPath });
  if (attr.referrer) rows.push({ label: "Referrer", value: attr.referrer });
  return rows;
}
