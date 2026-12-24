import { getJourneyById } from "./journeys.js";
import { listActivitiesForTraveller } from "./crmActivities.js";
import { listCrmTasksForTraveller } from "./crmTasks.js";

const CHANGE_EVENT_TYPES = new Set([
  "quote_change_request",
  "quote_accepted_public",
  "quote_viewed",
  "status_change",
  "amendment",
  "revision",
]);

function humanTaskTitle(task) {
  const st = String(task.status ?? "");
  const prefix = st === "done" ? "Task completed" : st === "cancelled" ? "Task cancelled" : "Task";
  return `${prefix}: ${task.title}`;
}

function mergeFeeds(activities, dealEvents, tasks = []) {
  const rows = [
    ...activities.map((a) => ({
      id: `act:${a.id}`,
      kind: "activity",
      at: a.createdAt,
      title: a.outcome || a.channel || "Activity",
      body: a.note || a.reason || "",
      meta: {
        channel: a.channel,
        direction: a.direction,
        automated: a.automated,
        authorId: a.authorId,
      },
    })),
    ...dealEvents.map((e) => ({
      id: `evt:${e.id}`,
      kind: "deal_event",
      at: e.createdAt,
      title: e.eventType || "Deal update",
      body: e.message || "",
      meta: {
        fromStatus: e.fromStatus,
        toStatus: e.toStatus,
      },
    })),
    ...tasks.map((t) => ({
      id: `task:${t.id}`,
      kind: "task",
      at: t.completedAt || t.createdAt,
      title: humanTaskTitle(t),
      body: t.description || t.taskType || "",
      meta: {
        taskType: t.taskType,
        status: t.status,
        ownerId: t.ownerId,
        journeyNumber: t.journeyNumber,
      },
    })),
  ];
  rows.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
  return rows;
}

export async function getJourneyActivityFeed(journeyId, { limit = 60 } = {}) {
  const journey = await getJourneyById(journeyId);
  if (!journey) return { error: "Journey not found.", status: 404 };

  const activities = await listActivitiesForTraveller(journey.travellerId, { limit });
  const tasks = await listCrmTasksForTraveller(journey.travellerId, { status: "all" });
  let dealEvents = [];
  if (journey.legacyDealId) {
    const { listDealEvents } = await import("../deals.js");
    dealEvents = await listDealEvents(journey.legacyDealId);
  }

  const items = mergeFeeds(activities, dealEvents, tasks).slice(0, limit);
  return { journey, items };
}

export async function getJourneyChangesFeed(journeyId, { limit = 40 } = {}) {
  const journey = await getJourneyById(journeyId);
  if (!journey) return { error: "Journey not found.", status: 404 };

  const dealId = journey.legacyDealId;
  if (!dealId) return { journey, items: [] };

  const { getDealDetail } = await import("../deals.js");
  const detail = await getDealDetail(dealId);
  const { listDealEvents } = await import("../deals.js");
  const events = (await listDealEvents(dealId)).filter((e) => {
    const t = String(e.eventType ?? "").toLowerCase();
    if (CHANGE_EVENT_TYPES.has(t)) return true;
    if (t.includes("quote") || t.includes("change") || t.includes("revision")) return true;
    if (e.fromStatus && e.toStatus && e.fromStatus !== e.toStatus) return true;
    return false;
  });

  const proposals = detail?.proposals ?? [];
  const changeRequests = proposals
    .filter((p) => p.changeRequestAt)
    .map((p) => ({
      id: `chg:${p.id}`,
      kind: "quote_change",
      at: p.changeRequestAt,
      title: `Change request · ${p.quoteNumber ?? `v${p.version}`}`,
      body: p.changeRequestNote || "",
      meta: { proposalId: p.id, version: p.version },
    }));

  const items = [
    ...changeRequests,
    ...events.map((e) => ({
      id: `evt:${e.id}`,
      kind: "deal_event",
      at: e.createdAt,
      title: e.eventType,
      body: e.message,
      meta: { fromStatus: e.fromStatus, toStatus: e.toStatus },
    })),
  ]
    .filter((r) => r.at)
    .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
    .slice(0, limit);

  return { journey, dealId, items };
}