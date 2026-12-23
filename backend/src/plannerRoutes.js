import { Router } from "express";
import { runPlannerTurn } from "./planner/turn.js";
import { getPlannerBootstrap, rankPackages } from "./planner/match.js";
import { normalizeSlots, slotsReadyForCompose } from "./planner/slots.js";
import { buildItineraryPublic, getPackageBySlugPublic } from "./packages.js";

const router = Router();

function plannerEnabled() {
  const flag = String(process.env.PLANNER_ENABLED ?? "true").toLowerCase();
  return flag !== "false" && flag !== "0";
}

router.use((_req, res, next) => {
  if (!plannerEnabled()) {
    res.status(503).json({ error: "Trip planner is not available." });
    return;
  }
  next();
});

router.get("/bootstrap", async (_req, res) => {
  try {
    const data = await getPlannerBootstrap();
    res.json(data);
  } catch (err) {
    console.error("planner bootstrap error", err);
    res.status(500).json({ error: "Could not load planner options." });
  }
});

router.post("/candidates", async (req, res) => {
  try {
    const slots = normalizeSlots(req.body?.slots ?? {});
    const text = String(req.body?.text ?? slots.initialMessage ?? "").trim();
    const result = await rankPackages({
      text,
      vibeId: slots.vibeId,
      budgetBand: slots.budgetBand,
      limit: Number(req.body?.limit) || 8,
    });
    if (result.error) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }
    res.json({ candidates: result.candidates, preferredTheme: result.preferredTheme });
  } catch (err) {
    console.error("planner candidates error", err);
    res.status(500).json({ error: "Could not load candidates." });
  }
});

router.post("/turn", async (req, res) => {
  try {
    const result = await runPlannerTurn(req.body ?? {});
    if (result.error) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error("planner turn error", err);
    res.status(500).json({ error: "Could not process planner turn." });
  }
});

router.post("/compose", async (req, res) => {
  try {
    const slots = normalizeSlots(req.body?.slots ?? req.body ?? {});
    const ready =
      slotsReadyForCompose(slots) ||
      slotsReadyForCompose(slots, { namedDestination: true });
    if (!ready) {
      res.status(400).json({
        error: "packageSlug, dayCount, and travellers are required to create a trip.",
      });
      return;
    }

    const pkg = await getPackageBySlugPublic(slots.packageSlug);
    if (!pkg) {
      res.status(404).json({ error: "Package not found." });
      return;
    }

    const built = await buildItineraryPublic(
      slots.packageSlug,
      slots.dayCount,
      slots.startDate ?? "",
    );

    res.json({
      destinationSlug: pkg.destinationSlug ?? pkg.slug,
      packageSlug: pkg.slug,
      dayCount: slots.dayCount,
      startDate: slots.startDate ?? null,
      packagePrice: pkg.packagePrice,
      priceCurrency: pkg.priceCurrency ?? "INR",
      segments: built.segments,
      route: built.route,
      tripIncludes: built.tripIncludes,
      tripExcludes: built.tripExcludes,
      days: built.days,
    });
  } catch (err) {
    console.error("planner compose error", err);
    res.status(500).json({ error: "Could not compose itinerary." });
  }
});

export default router;
