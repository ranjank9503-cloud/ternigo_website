import "dotenv/config";
import express from "express";
import cors from "cors";
import { checkDb, initDb } from "./db.js";
import { getPublicCatalog, hydrateCatalogCache } from "./catalog.js";
import { getFaqPublic, hydrateFaqCache } from "./faq.js";
import { getPageSeoPublic, hydratePageSeoCache } from "./pageSeo.js";
import { hydrateTemplatesCache } from "./destinations.js";
import { hydrateLibraryCache } from "./itineraryLibrary.js";
import {
  hydrateDestinationProfilesCache,
} from "./destinationProfiles.js";
import {
  getPropertyProfilePublic,
  hydratePropertyProfilesCache,
  listPropertiesPublic,
} from "./propertyProfiles.js";
import {
  confirmSharedItinerary,
  createBooking,
  getBookingById,
  getBookingByShareToken,
} from "./bookings.js";
import {
  loadBookingForIdPdf,
  loadBookingForSharedPdf,
  sendItineraryPdfResponse,
} from "./itineraryPdf.js";
import {
  buildItineraryPublic,
  durationToDayCount,
  getPackageBySlugPublic,
  listPackagesPublic,
} from "./packages.js";
import {
  getDestinationProfilePublic,
  listDestinationProfilesPublic,
  listFeaturedDestinationProfilesPublic,
} from "./destinationProfiles.js";
import { createJourneyInquiry } from "./journeyInquiries.js";
import adminRoutes from "./adminRoutes.js";
import authRoutes from "./authRoutes.js";
import {
  createUserSessionToken,
  isUserAuthConfigured,
  resolveUserIdFromRequest,
  validateLoginBody,
  validateSignupBody,
} from "./travelerAuth.js";
import { authenticateTraveler, registerTraveler } from "./users.js";
import internalRoutes from "./internalRoutes.js";
import plannerRoutes from "./plannerRoutes.js";

function normalizeBrowserOrigin(origin) {
  try {
    const u = new URL(origin);
    return `${u.protocol}//${u.host}`;
  } catch {
    return String(origin).trim().replace(/\/$/, "");
  }
}

function parseOriginList(raw) {
  return String(raw ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean)
    .map(normalizeBrowserOrigin);
}

const corsOrigins = new Set(
  parseOriginList(process.env.CORS_ORIGIN || "http://localhost:3000,http://127.0.0.1:3000"),
);
for (const origin of parseOriginList(process.env.PUBLIC_APP_URL)) {
  corsOrigins.add(origin);
}

function vercelDeploymentHints() {
  return [
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
    process.env.VERCEL_URL,
    process.env.VERCEL_BRANCH_URL,
    process.env.VERCEL_PROJECT_NAME,
  ]
    .filter(Boolean)
    .join(" ");
}

/** Safety net when CORS_ORIGIN was never set on ternigo-api-staging. */
function isTernigoStagingApiDeployment() {
  return /ternigo-api-staging/i.test(vercelDeploymentHints());
}

/** Safety net for production web (custom domain + default Vercel alias). */
function isTernigoProductionApiDeployment() {
  return /ternigo-api-one|(^|\s)ternigo-api(\s|$)/i.test(vercelDeploymentHints());
}

function isTernigoProductionWebOrigin(origin) {
  try {
    const { hostname, protocol } = new URL(origin);
    if (protocol !== "https:") return false;
    if (hostname === "ternigo-web.vercel.app") return true;
    if (hostname === "ternigo.com" || hostname === "www.ternigo.com") return true;
    return hostname.startsWith("ternigo-web-") && hostname.endsWith(".vercel.app");
  } catch {
    return false;
  }
}

function isTernigoStagingWebOrigin(origin) {
  try {
    const { hostname, protocol } = new URL(origin);
    if (protocol !== "https:") return false;
    if (hostname === "ternigo-web-staging.vercel.app") return true;
    return (
      hostname.startsWith("ternigo-web-staging-") &&
      hostname.endsWith(".vercel.app")
    );
  } catch {
    return false;
  }
}

/** Vercel branch/preview URLs: `ternigo-web-staging-git-main-ternigo.vercel.app` */
function isVercelPreviewForConfiguredWeb(origin) {
  if (process.env.CORS_ALLOW_VERCEL_PREVIEWS === "false") return false;
  try {
    const { hostname, protocol } = new URL(origin);
    if (protocol !== "https:" || !hostname.endsWith(".vercel.app")) return false;
    for (const entry of corsOrigins) {
      let baseHost;
      try {
        baseHost = new URL(entry).hostname;
      } catch {
        continue;
      }
      if (!baseHost.endsWith(".vercel.app")) continue;
      const projectSlug = baseHost.split(".")[0];
      if (hostname === baseHost || hostname.startsWith(`${projectSlug}-`)) {
        return true;
      }
    }
  } catch {
    return false;
  }
  return false;
}

function isCorsOriginAllowed(origin) {
  if (!origin) return true;
  const normalized = normalizeBrowserOrigin(origin);
  if (corsOrigins.has(normalized)) return true;
  if (isTernigoStagingApiDeployment() && isTernigoStagingWebOrigin(normalized)) {
    return true;
  }
  if (isTernigoProductionApiDeployment() && isTernigoProductionWebOrigin(normalized)) {
    return true;
  }
  return isVercelPreviewForConfiguredWeb(normalized);
}

const CORS_ALLOWED_METHODS = "GET,POST,PUT,PATCH,DELETE,OPTIONS";
const CORS_ALLOWED_HEADERS = "Content-Type,Authorization,Accept";

function applyCorsHeaders(res, origin) {
  if (!origin) return;
  res.setHeader("Access-Control-Allow-Origin", normalizeBrowserOrigin(origin));
  res.setHeader("Access-Control-Allow-Methods", CORS_ALLOWED_METHODS);
  res.setHeader("Access-Control-Allow-Headers", CORS_ALLOWED_HEADERS);
  res.setHeader("Vary", "Origin");
}

const app = express();

app.use(
  cors({
    origin(origin, callback) {
      if (isCorsOriginAllowed(origin)) {
        callback(null, origin || true);
        return;
      }
      console.warn("CORS blocked origin:", origin);
      callback(null, false);
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "Accept"],
  }),
);

/** When origin is denied, `cors` calls next() on OPTIONS and admin auth returns 401 without ACAO. */
app.use((req, res, next) => {
  if (req.method !== "OPTIONS" || res.headersSent) {
    next();
    return;
  }
  const origin = req.headers.origin;
  if (!origin) {
    next();
    return;
  }
  if (!isCorsOriginAllowed(origin)) {
    res.status(403).end();
    return;
  }
  applyCorsHeaders(res, origin);
  res.status(204).end();
});
app.post(
  "/api/webhooks/razorpay",
  express.raw({ type: "application/json" }),
  async (req, res) => {
    try {
      const rawBody = req.body?.toString?.() ?? "";
      const signature = String(req.headers["x-razorpay-signature"] ?? "");
      const { verifyRazorpayWebhookSignature } = await import("./razorpay.js");
      if (!verifyRazorpayWebhookSignature(rawBody, signature)) {
        res.status(401).json({ error: "Invalid signature." });
        return;
      }
      const payload = JSON.parse(rawBody || "{}");
      const event = payload.event;
      const linkEntity =
        payload.payload?.payment_link?.entity ??
        payload.payload?.payment_link?.entity;
      const linkId = linkEntity?.id;
      if (
        (event === "payment_link.paid" || event === "payment_link.partially_paid") &&
        linkId
      ) {
        const { markPaymentPaidByRazorpayLinkId } = await import("./dealPayments.js");
        await markPaymentPaidByRazorpayLinkId(linkId);
      }
      res.json({ ok: true });
    } catch (err) {
      console.error("razorpay webhook error", err);
      res.status(500).json({ error: "Webhook failed." });
    }
  },
);

// Default 100kb is too small for full itinerary library saves (~120kb+ with galleries).
app.use(express.json({ limit: "4mb" }));

app.use(async (_req, _res, next) => {
  try {
    await hydrateCatalogCache();
    await hydrateDestinationProfilesCache();
    await hydratePropertyProfilesCache();
    await hydrateTemplatesCache();
    await hydrateLibraryCache();
    await hydrateFaqCache();
    await hydratePageSeoCache();
  } catch (err) {
    console.error("content hydrate error", err);
  }
  next();
});

app.get("/health", async (_req, res) => {
  const database = await checkDb();
  res.json({
    ok: true,
    service: "ternigo-api",
    database,
  });
});

const apiInfo = { name: "Ternigo API", version: "0.1.0" };

app.get("/", (_req, res) => {
  res.json(apiInfo);
});

app.get("/api", (_req, res) => {
  res.json(apiInfo);
});

app.get("/api/faq", async (_req, res) => {
  res.json(getFaqPublic());
});

app.get("/api/page-seo", async (_req, res) => {
  res.json(getPageSeoPublic());
});

app.get("/api/catalog", async (_req, res) => {
  const catalog = await getPublicCatalog();
  const featuredDestinationProfiles = await listFeaturedDestinationProfilesPublic();
  res.json({ ...catalog, featuredDestinationProfiles });
});

app.get("/api/destinations", async (_req, res) => {
  res.json({ destinations: await listDestinationProfilesPublic() });
});

app.get("/api/destinations/:slug", async (req, res) => {
  const destination = await getDestinationProfilePublic(req.params.slug);
  if (!destination) {
    res.status(404).json({ error: "Destination not found." });
    return;
  }
  res.json(destination);
});

app.get("/api/properties", async (req, res) => {
  const destinationSlug =
    typeof req.query.destination === "string" ? req.query.destination : "";
  res.json({ properties: await listPropertiesPublic({ destinationSlug }) });
});

app.get("/api/properties/:slug", async (req, res) => {
  const property = await getPropertyProfilePublic(req.params.slug);
  if (!property) {
    res.status(404).json({ error: "Property not found." });
    return;
  }
  res.json(property);
});

app.get("/api/packages", async (req, res) => {
  const themeSlug = typeof req.query.themeSlug === "string" ? req.query.themeSlug.trim() : "";
  const result = await listPackagesPublic(themeSlug ? { themeSlug } : {});
  if (result.error) {
    res.status(result.status ?? 400).json({ error: result.error });
    return;
  }
  res.json({
    packages: result.packages,
    ...(result.theme ? { theme: result.theme } : {}),
  });
});

app.get("/api/packages/:slug", async (req, res) => {
  const pkg = await getPackageBySlugPublic(req.params.slug);
  if (!pkg) {
    res.status(404).json({ error: "Package not found." });
    return;
  }
  res.json(pkg);
});

app.get("/api/packages/:slug/itinerary", async (req, res) => {
  const pkg = await getPackageBySlugPublic(req.params.slug);
  if (!pkg) {
    res.status(404).json({ error: "Package not found." });
    return;
  }

  const daysParam = req.query.days;
  const duration = typeof req.query.duration === "string" ? req.query.duration : "";
  const startDate = typeof req.query.startDate === "string" ? req.query.startDate : "";
  const dayCount =
    daysParam !== undefined
      ? Number(daysParam)
      : durationToDayCount(duration || "5 - 7 Days");

  const built = await buildItineraryPublic(pkg.slug, dayCount, startDate);

  res.json({
    destinationSlug: pkg.slug,
    packageSlug: pkg.slug,
    destinationProfileSlug: pkg.destinationSlug ?? pkg.slug,
    dayCount,
    startDate: startDate || null,
    packagePrice: pkg.packagePrice,
    ...(pkg.packagePriceBasis ? { packagePriceBasis: pkg.packagePriceBasis } : {}),
    priceCurrency: pkg.priceCurrency ?? "INR",
    segments: built.segments,
    route: built.route,
    tripIncludes: built.tripIncludes,
    tripExcludes: built.tripExcludes,
    tripNotes: built.tripNotes,
    days: built.days,
  });
});

app.post("/api/bookings", async (req, res) => {
  try {
    const { resolveUserIdFromRequest } = await import("./travelerAuth.js");
    const userId = resolveUserIdFromRequest(req);
    const result = await createBooking(req.body ?? {}, { userId });
    if (result.error) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.status(result.status).json({ id: result.booking.id, ok: true });
  } catch (err) {
    console.error("booking error", err);
    res.status(500).json({ error: "Could not save booking." });
  }
});

app.get("/api/bookings/shared/:token/itinerary.pdf", async (req, res) => {
  try {
    const booking = await loadBookingForSharedPdf(req.params.token);
    if (!booking) {
      res.status(404).json({ error: "Itinerary link not found or not ready yet." });
      return;
    }
    await sendItineraryPdfResponse(res, { ...booking, shareToken: booking.shareToken ?? req.params.token });
  } catch (err) {
    console.error("shared itinerary pdf error", err?.message ?? err, err?.stack);
    res.status(500).json({ error: "Could not generate itinerary PDF." });
  }
});

app.get("/api/quotes/public/:token", async (req, res) => {
  try {
    const { getPublicQuoteByToken } = await import("./quotePublic.js");
    const recordView = req.query.track !== "0";
    const result = await getPublicQuoteByToken(req.params.token, { recordView });
    if (result.error) {
      res.status(result.status ?? 404).json({ error: result.error });
      return;
    }
    res.json(result.payload);
  } catch (err) {
    console.error("public quote fetch error", err);
    res.status(500).json({ error: "Could not load quote." });
  }
});

app.post("/api/quotes/public/:token/accept", async (req, res) => {
  try {
    const { acceptPublicQuote } = await import("./quotePublic.js");
    const result = await acceptPublicQuote(req.params.token, req.body ?? {});
    if (result.error) {
      res.status(result.status ?? 400).json({
        error: result.error,
        blockReason: result.blockReason ?? undefined,
      });
      return;
    }
    res.json({ ok: true, payload: result.payload });
  } catch (err) {
    console.error("public quote accept error", err);
    res.status(500).json({ error: "Could not accept quote." });
  }
});

app.post("/api/quotes/public/:token/change-request", async (req, res) => {
  try {
    const { submitPublicQuoteChangeRequest } = await import("./quotePublic.js");
    const result = await submitPublicQuoteChangeRequest(req.params.token, req.body ?? {});
    if (result.error) {
      res.status(result.status ?? 400).json({
        error: result.error,
        blockReason: result.blockReason ?? undefined,
      });
      return;
    }
    res.json({ ok: true, payload: result.payload });
  } catch (err) {
    console.error("public quote change-request error", err);
    res.status(500).json({ error: "Could not send change request." });
  }
});

app.get("/api/bookings/shared/:token", async (req, res) => {
  try {
    const booking = await getBookingByShareToken(req.params.token);
    if (!booking) {
      res.status(404).json({ error: "Itinerary link not found or not ready yet." });
      return;
    }
    res.json(booking);
  } catch (err) {
    console.error("shared booking fetch error", err);
    res.status(500).json({ error: "Could not load itinerary." });
  }
});

app.post("/api/bookings/shared/:token/confirm", async (req, res) => {
  try {
    if (!isUserAuthConfigured()) {
      res.status(503).json({ error: "Account sign-up is not configured on the server." });
      return;
    }

    let userId = resolveUserIdFromRequest(req);
    let sessionToken = null;
    let user = null;

    if (!userId) {
      const body = req.body ?? {};
      const mode = String(body.mode ?? "signup").trim();

      if (mode === "login") {
        const parsed = validateLoginBody(body);
        if (parsed.error) {
          res.status(parsed.status ?? 400).json({ error: parsed.error });
          return;
        }
        const auth = await authenticateTraveler(parsed);
        if (auth.error) {
          res.status(auth.status).json({ error: auth.error });
          return;
        }
        userId = auth.user.id;
        user = auth.user;
        sessionToken = createUserSessionToken(userId);
      } else {
        const parsed = validateSignupBody(body);
        if (parsed.error) {
          res.status(parsed.status ?? 400).json({
            error: parsed.error,
            ...(parsed.fieldErrors ? { fieldErrors: parsed.fieldErrors } : {}),
          });
          return;
        }
        const registered = await registerTraveler(parsed);
        if (registered.error) {
          res.status(registered.status).json({
            error: registered.error,
            ...(registered.fieldErrors ? { fieldErrors: registered.fieldErrors } : {}),
          });
          return;
        }
        userId = registered.user.id;
        user = registered.user;
        sessionToken = createUserSessionToken(userId);
      }
    }

    const result = await confirmSharedItinerary(req.params.token, userId);
    if (result.error) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    if (!sessionToken) {
      sessionToken = createUserSessionToken(userId);
    }

    res.status(result.status).json({
      ok: true,
      alreadyConfirmed: Boolean(result.alreadyConfirmed),
      booking: result.booking,
      token: sessionToken,
      user,
    });
  } catch (err) {
    console.error("shared booking confirm error", err);
    res.status(500).json({ error: "Could not confirm itinerary." });
  }
});

app.get("/api/bookings/:id/itinerary.pdf", async (req, res) => {
  try {
    const booking = await loadBookingForIdPdf(req.params.id);
    if (!booking) {
      res.status(404).json({ error: "Booking not found." });
      return;
    }
    await sendItineraryPdfResponse(res, booking);
  } catch (err) {
    console.error("booking itinerary pdf error", err);
    res.status(500).json({ error: "Could not generate itinerary PDF." });
  }
});

app.get("/api/bookings/:id", async (req, res) => {
  try {
    const booking = await getBookingById(req.params.id);
    if (!booking) {
      res.status(404).json({ error: "Booking not found." });
      return;
    }
    res.json(booking);
  } catch (err) {
    console.error("booking fetch error", err);
    res.status(500).json({ error: "Could not load booking." });
  }
});

app.use("/api/planner", plannerRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/internal", internalRoutes);
app.use("/api/admin", adminRoutes);

app.post("/api/journey-inquiries", async (req, res) => {
  try {
    const result = await createJourneyInquiry(req.body ?? {});
    if (result.error) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.status(result.status).json({ id: result.inquiry.id, ok: true });
  } catch (err) {
    console.error("journey-inquiry error", err);
    res.status(500).json({ error: "Could not save inquiry." });
  }
});

await initDb().catch((err) => {
  console.error("initDb failed", err);
});

export default app;
