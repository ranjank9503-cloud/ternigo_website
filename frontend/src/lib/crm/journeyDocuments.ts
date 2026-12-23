import type { CrmTravellerRecord, DealDetail } from "@/lib/adminCrmApi";
import { checklistIconClass, checklistIconGlyph, type JourneyChecklistState } from "@/lib/crm/journeyChecklist";

export type JourneyDocumentItem = {
  id: string;
  title: string;
  detail: string;
  state: JourneyChecklistState;
  chipLabel: string;
  chipClass: string;
};

export type JourneyDocumentSection = {
  id: string;
  heading: string;
  progressLabel: string;
  items: JourneyDocumentItem[];
};

function docChip(state: JourneyChecklistState): { label: string; className: string } {
  switch (state) {
    case "done":
      return { label: "Verified", className: "crm-chip bg-[#e3f4f2] text-[var(--crm-success)]" };
    case "warn":
      return { label: "Re-requested", className: "crm-chip bg-[#fdecea] text-[var(--crm-danger)]" };
    case "blocked":
      return { label: "Missing", className: "crm-chip crm-chip--overdue" };
    case "locked":
      return { label: "Not started", className: "crm-chip bg-[var(--crm-soft)] text-[var(--crm-ink-muted)]" };
    default:
      return { label: "Waiting", className: "crm-chip crm-chip--today" };
  }
}

function stageRank(status: string | undefined): number {
  const order = ["C1_HANDOVER", "C2_SUPPLIERS", "C3_DOCUMENTS", "C4_PRE_DEPARTURE", "C5_ON_TRIP", "C6_POST_TRIP", "C7_COMPLETE"];
  const idx = status ? order.indexOf(status) : -1;
  return idx >= 0 ? idx : -1;
}

function passportState(opStatus: string | undefined): JourneyChecklistState {
  const r = stageRank(opStatus);
  if (r >= stageRank("C4_PRE_DEPARTURE")) return "done";
  if (opStatus === "C3_DOCUMENTS") return "pending";
  if (r >= stageRank("C2_SUPPLIERS")) return "pending";
  return "locked";
}

function panState(opStatus: string | undefined): JourneyChecklistState {
  const r = stageRank(opStatus);
  if (r >= stageRank("C4_PRE_DEPARTURE")) return "done";
  if (opStatus === "C3_DOCUMENTS") return "warn";
  return "locked";
}

function photoState(opStatus: string | undefined): JourneyChecklistState {
  const r = stageRank(opStatus);
  if (r >= stageRank("C3_DOCUMENTS")) return "done";
  if (opStatus === "C2_SUPPLIERS") return "pending";
  return "locked";
}

function item(
  id: string,
  title: string,
  detail: string,
  state: JourneyChecklistState,
): JourneyDocumentItem {
  const chip = docChip(state);
  return { id, title, detail, state, chipLabel: chip.label, chipClass: chip.className };
}

export function buildJourneyDocumentSections(
  detail: DealDetail | null,
  traveller: CrmTravellerRecord | null,
): JourneyDocumentSection[] {
  const op = detail?.tripOperation;
  const opStatus = op?.status;
  const leadName =
    detail?.deal?.contactName || traveller?.name || traveller?.phoneE164 || "Lead traveller";
  const travelers = op?.travelers ?? detail?.deal?.travelers ?? 1;

  const leadItems: JourneyDocumentItem[] = [
    item(
      "passport",
      "Passport · front and back",
      opStatus === "C3_DOCUMENTS"
        ? "Collect in ops workspace · validate 6 months past return"
        : stageRank(opStatus) >= stageRank("C4_PRE_DEPARTURE")
          ? "Verified for ready-to-travel gate"
          : "Unlocks in documents stage",
      passportState(opStatus),
    ),
    item(
      "pan",
      "PAN card · needed for TCS",
      opStatus === "C3_DOCUMENTS"
        ? "Reject blurry uploads from portal · re-request on WhatsApp"
        : stageRank(opStatus) >= stageRank("C4_PRE_DEPARTURE")
          ? "On file for TCS filing"
          : "Required before balance settlement",
      panState(opStatus),
    ),
    item(
      "photo",
      "Photo · white background",
      "For e-VOA and partner manifests",
      photoState(opStatus),
    ),
  ];

  const leadVerified = leadItems.filter((i) => i.state === "done").length;
  const sections: JourneyDocumentSection[] = [
    {
      id: "lead",
      heading: `${leadName} · lead traveller`,
      progressLabel: `${leadVerified} of ${leadItems.length}`,
      items: leadItems,
    },
  ];

  if (travelers > 1) {
    const coItems: JourneyDocumentItem[] = [
      item(
        "co-passport",
        "Passport · front and back",
        opStatus === "C3_DOCUMENTS"
          ? "Automations remind every 5 days until uploaded"
          : "Unlocks with lead traveller docs",
        passportState(opStatus),
      ),
      item("co-photo", "Photo · white background", "Matches lead traveller rules", photoState(opStatus)),
    ];
    const coVerified = coItems.filter((i) => i.state === "done").length;
    sections.push({
      id: "co",
      heading: "Co-traveller",
      progressLabel: `${coVerified} of ${coItems.length}`,
      items: coItems,
    });
  }

  const issuedItems: JourneyDocumentItem[] = [
    item(
      "evoa",
      "Destination entry (e-VOA / visa)",
      "Applied after passports verified · approval usually 2 days",
      stageRank(opStatus) >= stageRank("C4_PRE_DEPARTURE") ? "done" : "locked",
    ),
    item(
      "insurance",
      "Travel insurance",
      "Policy issued once passport details are final",
      stageRank(opStatus) >= stageRank("C5_ON_TRIP") ? "done" : "locked",
    ),
    item(
      "etickets",
      "E-tickets / PNR",
      op?.bookingConfirmedAt
        ? `Booking confirmed ${op.bookingConfirmedAt.slice(0, 10)}`
        : "Issued after partner confirmations",
      op?.bookingConfirmedAt ? "done" : "locked",
    ),
  ];

  sections.push({
    id: "issued",
    heading: "Issued by us",
    progressLabel: "Travel kit",
    items: issuedItems,
  });

  return sections;
}

export function countOpenJourneyDocuments(sections: JourneyDocumentSection[]): number {
  let n = 0;
  for (const sec of sections) {
    for (const it of sec.items) {
      if (it.state === "warn" || it.state === "blocked" || it.state === "pending") n += 1;
    }
  }
  return n;
}

export { checklistIconClass, checklistIconGlyph };