import { listTripOperations } from "../tripOperations.js";
import { getJourneyByLegacyDealId } from "./journeys.js";
import { getJourneyGatesByJourneyId } from "./crmJourneyGates.js";
import { countOpenTripIssues, listTripIssues } from "./crmJourneyTripIssues.js";
import { getPool } from "../db.js";
import {
  istCalendarDate,
  latestCheckInsForJourneysOnDate,
  summarizeCheckInForBoard,
} from "./crmJourneyDailyCheckIns.js";

function daysUntil(isoDate) {
  if (!isoDate) return null;
  const d = new Date(`${isoDate.slice(0, 10)}T00:00:00Z`);
  const now = new Date();
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  return Math.round((d.getTime() - today.getTime()) / (24 * 60 * 60 * 1000));
}

function tripDayOnGround(departureDate) {
  const d = daysUntil(departureDate);
  if (d == null || d > 0) return null;
  return Math.abs(d) + 1;
}

function nextTouchpointLabel(row) {
  const d = row.daysUntilDeparture;
  if (row.gateTone === "danger" && d != null) {
    if (d <= 7) return "Team Lead call today · cancel by policy at T-7";
    return row.gateLabel;
  }
  if (row.gateTone === "warn") return row.gateLabel;
  if (d === 1) return "T-1 reminder tomorrow";
  if (d != null && d <= 3) return `Pre-departure touch · T-${d}`;
  if (d != null) return `Gate review · T-${d}`;
  return "—";
}

function whereTodayLabel(row) {
  const day = tripDayOnGround(row.departureDate);
  const dest = row.destinationLabel || "Trip";
  if (day != null) return `${dest} · day ${day}`;
  return dest;
}

function gateSummary(gates) {
  if (!gates) return { label: "—", tone: "muted" };
  if (gates.ready) return { label: "Ready to travel", tone: "ok" };
  const blockers = gates.blockers ?? [];
  if (blockers.some((b) => /balance|payment|overdue/i.test(String(b)))) {
    return { label: blockers[0] ?? "Blocked", tone: "danger" };
  }
  if (blockers.length) return { label: blockers[0], tone: "warn" };
  return { label: "Not ready", tone: "warn" };
}

async function enrichOpRow(op, openIssuesByJourney) {
  const journey = op.dealId ? await getJourneyByLegacyDealId(op.dealId) : null;
  let gate = null;
  if (journey?.id) {
    try {
      const g = await getJourneyGatesByJourneyId(journey.id);
      gate = g.gates ?? null;
    } catch {
      gate = null;
    }
  }
  const gs = gateSummary(gate);
  const issueFlags = journey?.id ? openIssuesByJourney.get(journey.id) ?? 0 : 0;
  return {
    opId: op.id,
    dealId: op.dealId,
    journeyId: journey?.id ?? null,
    journeyNumber: journey?.journeyNumber ?? null,
    contactName: op.contactName,
    destinationLabel: op.destinationLabel,
    assignedOps: op.assignedOps,
    departureDate: op.departureDate,
    returnDate: journey?.returnDate ?? null,
    status: op.status,
    travelers: op.travelers,
    daysUntilDeparture: daysUntil(op.departureDate),
    gateLabel: gs.label,
    gateTone: gs.tone,
    openIssues: issueFlags,
    nextTouchpoint: nextTouchpointLabel({ gateLabel: gs.label, gateTone: gs.tone, daysUntilDeparture: daysUntil(op.departureDate) }),
    whereToday: whereTodayLabel({
      destinationLabel: op.destinationLabel,
      departureDate: op.departureDate,
    }),
    checkIn: { label: "—", tone: "muted" },
  };
}

export async function getDeparturesBoard() {
  const ops = await listTripOperations();
  const issueCounts = await listTripIssues({ openOnly: true });
  const openIssuesByJourney = new Map();
  for (const iss of issueCounts) {
    openIssuesByJourney.set(
      iss.journeyId,
      (openIssuesByJourney.get(iss.journeyId) ?? 0) + 1,
    );
  }

  const departingSoon = [];
  const travellingNow = [];
  const postTrip = [];
  for (const o of ops) {
    if (o.status === "C5_ON_TRIP") travellingNow.push(o);
    else if (o.status === "C6_POST_TRIP") postTrip.push(o);
    else if (o.status !== "C7_COMPLETE" && o.status !== "C_CANCELLED") {
      const d = daysUntil(o.departureDate);
      if (d != null && d <= 14) departingSoon.push(o);
    }
  }
  const byDep = (a, b) =>
    new Date(a.departureDate ?? 0).getTime() - new Date(b.departureDate ?? 0).getTime();
  departingSoon.sort(byDep);
  travellingNow.sort(byDep);
  postTrip.sort(byDep);

  const [depRows, travelRows, backRows] = await Promise.all([
    Promise.all(departingSoon.slice(0, 25).map((op) => enrichOpRow(op, openIssuesByJourney))),
    Promise.all(travellingNow.slice(0, 25).map((op) => enrichOpRow(op, openIssuesByJourney))),
    Promise.all(postTrip.slice(0, 25).map((op) => enrichOpRow(op, openIssuesByJourney))),
  ]);

  const travelJourneyIds = travelRows.map((r) => r.journeyId).filter(Boolean);
  const checkInsByJourney = await latestCheckInsForJourneysOnDate(travelJourneyIds, istCalendarDate());
  for (const row of travelRows) {
    row.checkIn = summarizeCheckInForBoard(
      row.journeyId ? checkInsByJourney.get(row.journeyId) : null,
      { openIssues: row.openIssues },
    );
  }

  const openMeta = await countOpenTripIssues();
  const readyCount = depRows.filter((r) => r.gateTone === "ok").length;
  const blockedCount = depRows.length - readyCount;

  const pool = getPool();
  let feedbackDue = postTrip.length;
  if (pool) {
    const fb = await pool.query(
      `SELECT COUNT(*)::int AS n
       FROM journeys j
       WHERE j.journey_status NOT IN ('Complete', 'Cancelled')
         AND j.return_date IS NOT NULL AND j.return_date < CURRENT_DATE`,
    );
    feedbackDue = fb.rows[0]?.n ?? feedbackDue;
  }

  const openIssues = issueCounts.slice(0, 40);
  const featured =
    openIssues.find((i) => i.severity === "safety") ??
    openIssues.find((i) => i.severity === "day_affected") ??
    openIssues[0] ??
    null;

  return {
    kpis: {
      departingSoon: departingSoon.length,
      departingReady: readyCount,
      departingBlocked: blockedCount,
      travellingNow: travellingNow.length,
      travellingCheckedInToday: travelRows.filter((r) => r.checkIn?.tone === "ok").length,
      openIssues: openMeta.open,
      nextIssueSlaDueAt: openMeta.nextSlaDueAt,
      feedbackDue,
    },
    departingSoon: depRows,
    travellingNow: travelRows,
    postTrip: backRows,
    openIssues,
    featuredIssue: featured,
  };
}