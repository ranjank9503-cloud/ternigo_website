"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import ItineraryDetailView from "@/components/booking/ItineraryDetailView";
import PlannerDestinationCards from "@/components/planner/PlannerDestinationCards";
import PlannerMap from "@/components/planner/PlannerMap";
import PlannerSlotBar from "@/components/planner/PlannerSlotBar";
import {
  EMPTY_SITE_CATALOG,
  fetchCatalog,
  type ItineraryDay,
  type ItineraryRouteStop,
  type ItinerarySegment,
  type SiteCatalog,
} from "@/lib/api";
import PlannerTripEnquiryModal from "@/components/planner/PlannerTripEnquiryModal";
import { durationLabelForDayCount } from "@/lib/duration";
import {
  type PlannerCandidate,
  type PlannerQuestion,
  type PlannerSlots,
  type PlannerTurnResponse,
  postPlannerCompose,
  postPlannerTurn,
  slotsCanCompose,
} from "@/lib/plannerApi";

type ChatMessage = {
  id: string;
  role: "assistant" | "user";
  text: string;
};

function messageId() {
  return `m-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/** Hide legacy numbered shortlists when we render destination cards. */
function messageWithoutNumberedShortlist(text: string) {
  const lines = text.split("\n");
  const filtered = lines.filter((line) => !/^\d+\.\s/.test(line.trim()));
  return filtered.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

function renderInlineMarkdown(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={i} className="font-semibold text-ocean">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

export default function TripPlanner() {
  const slotsRef = useRef<PlannerSlots>({});
  const [slots, setSlots] = useState<PlannerSlots>({});
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [question, setQuestion] = useState<PlannerQuestion | undefined>();
  const [mapCandidates, setMapCandidates] = useState<PlannerCandidate[]>([]);
  const [highlightedSlug, setHighlightedSlug] = useState<string | undefined>();
  const [phase, setPhase] = useState<string>("intake");
  const [planDays, setPlanDays] = useState<ItineraryDay[]>([]);
  const [planMeta, setPlanMeta] = useState<{
    packageSlug?: string;
    packagePrice?: number;
    tripIncludes?: string;
    tripExcludes?: string;
    segments?: ItinerarySegment[];
    route?: ItineraryRouteStop[];
  }>({});
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [bootstrapped, setBootstrapped] = useState(false);
  const [showPlanPanel, setShowPlanPanel] = useState(false);
  const [composingPlan, setComposingPlan] = useState(false);
  const [enquiryModalOpen, setEnquiryModalOpen] = useState(false);
  const [catalog, setCatalog] = useState<SiteCatalog>(EMPTY_SITE_CATALOG);
  const bottomRef = useRef<HTMLDivElement>(null);
  const planPanelRef = useRef<HTMLDivElement>(null);

  const applyTurn = useCallback((result: PlannerTurnResponse) => {
    slotsRef.current = result.slots;
    setSlots(result.slots);
    setQuestion(result.question);
    setPhase(result.phase);
    setHighlightedSlug(result.highlightedPackageSlug ?? result.slots.packageSlug);

    const map = result.mapCandidates?.length
      ? result.mapCandidates
      : result.candidates?.length
        ? result.candidates
        : [];
    setMapCandidates(map);

    if (result.assistantMessage) {
      setMessages((prev) => [
        ...prev,
        { id: messageId(), role: "assistant", text: result.assistantMessage },
      ]);
    }
    if (result.plan) {
      setPlanDays(result.plan.days);
      setPlanMeta({
        packageSlug: result.plan.packageSlug,
        packagePrice: result.plan.packagePrice,
        tripIncludes: result.plan.tripIncludes,
        tripExcludes: result.plan.tripExcludes,
        segments: result.plan.segments,
        route: result.plan.route,
      });
      setShowPlanPanel(true);
    }
  }, []);

  const runTurn = useCallback(
    async (payload: { message?: string; answer?: { questionId: string; value: string } }) => {
      setLoading(true);
      setError("");
      try {
        const result = await postPlannerTurn({
          slots: slotsRef.current,
          ...payload,
        });
        applyTurn(result);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Something went wrong.");
      } finally {
        setLoading(false);
      }
    },
    [applyTurn],
  );

  useEffect(() => {
    if (bootstrapped) return;
    setBootstrapped(true);
    void runTurn({});
  }, [bootstrapped, runTurn]);

  useEffect(() => {
    void fetchCatalog()
      .then(setCatalog)
      .catch(() => setCatalog(EMPTY_SITE_CATALOG));
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, question, loading]);

  async function onSubmitMessage(e: React.FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (!text || loading) return;
    setMessages((prev) => [...prev, { id: messageId(), role: "user", text }]);
    setInput("");
    setQuestion(undefined);
    await runTurn({ message: text });
  }

  async function onPickOption(questionId: string, value: string, label: string) {
    if (loading) return;
    setMessages((prev) => [...prev, { id: messageId(), role: "user", text: label }]);
    setQuestion(undefined);
    const resolvedId = questionId === "pick_custom" ? "pick_destination" : questionId;
    await runTurn({ answer: { questionId: resolvedId, value } });
  }

  const dayCountFallback = mapCandidates.find(
    (c) => c.packageSlug === slots.packageSlug,
  )?.itineraryDayCount;
  const effectiveDayCount = slots.dayCount ?? dayCountFallback;
  const canCreateTrip =
    phase === "plan" ||
    slotsCanCompose(slots, dayCountFallback) ||
    Boolean(slots.packageSlug && effectiveDayCount);

  function onCreateTrip() {
    setError("");
    if (!slotsRef.current.packageSlug) {
      setError("Pick a destination first — use the cards, map, or chat.");
      return;
    }
    setEnquiryModalOpen(true);
  }

  async function loadItineraryAfterEnquiry() {
    const base = slotsRef.current;
    const composeSlots: PlannerSlots = {
      ...base,
      dayCount: base.dayCount ?? dayCountFallback,
      travelers: base.travelers ?? 2,
    };
    if (!slotsCanCompose(composeSlots, dayCountFallback)) return;

    setComposingPlan(true);
    setShowPlanPanel(true);
    try {
      const plan = await postPlannerCompose(composeSlots);
      setPlanDays(plan.days);
      setPlanMeta({
        packageSlug: plan.packageSlug,
        packagePrice: plan.packagePrice,
        tripIncludes: plan.tripIncludes,
        tripExcludes: plan.tripExcludes,
        segments: plan.segments,
        route: plan.route,
      });
      setPhase("plan");
      slotsRef.current = composeSlots;
      setSlots(composeSlots);
    } catch {
      /* enquiry already saved; itinerary is optional */
    } finally {
      setComposingPlan(false);
    }
  }

  function onEnquirySubmitted() {
    setMessages((prev) => [
      ...prev,
      {
        id: messageId(),
        role: "assistant",
        text:
          "Thanks — your enquiry is in. Our travel experts will reach out shortly with personalised ideas for your trip.",
      },
    ]);
    void loadItineraryAfterEnquiry();
  }

  const bookSlug = planMeta.packageSlug ?? slots.packageSlug;
  const durationLabel = effectiveDayCount
    ? durationLabelForDayCount(effectiveDayCount)
    : undefined;
  const showDestinationCards =
    mapCandidates.length > 0 && phase !== "plan" && phase !== "intake";

  return (
    <div className="flex h-[calc(100dvh-5rem)] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lg">
      <PlannerSlotBar
        slots={slots}
        canCreate={canCreateTrip && Boolean(slots.packageSlug)}
        onCreateTrip={() => void onCreateTrip()}
        createPending={false}
      />

      <PlannerTripEnquiryModal
        open={enquiryModalOpen}
        onClose={() => setEnquiryModalOpen(false)}
        slots={slots}
        candidates={mapCandidates}
        inquiryDestinations={catalog.inquiryDestinations}
        travelStyles={catalog.travelStyles}
        durations={catalog.durations}
        dayCount={effectiveDayCount}
        onSubmitted={() => onEnquirySubmitted()}
      />

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <section className="flex min-h-[45%] w-full flex-col border-b border-slate-200 lg:min-h-0 lg:w-[42%] lg:border-b-0 lg:border-r">
          <div className="border-b border-slate-100 px-4 py-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-coral">Ternigo planner</p>
            <h1 className="font-display text-xl font-semibold text-ocean">Trip planning</h1>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
            {messages.map((msg, index) => {
              const isLastAssistant =
                msg.role === "assistant" && !messages.slice(index + 1).some((m) => m.role === "assistant");
              const assistantText =
                msg.role === "assistant" && isLastAssistant && showDestinationCards
                  ? messageWithoutNumberedShortlist(msg.text)
                  : msg.text;

              return (
                <div
                  key={msg.id}
                  className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[95%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      msg.role === "user" ? "bg-coral text-white" : "bg-slate-100 text-slate-800"
                    }`}
                  >
                    {msg.role === "assistant" ? renderInlineMarkdown(assistantText) : msg.text}
                  </div>
                </div>
              );
            })}

            {showDestinationCards ? (
              <PlannerDestinationCards
                candidates={mapCandidates}
                highlightedPackageSlug={highlightedSlug}
                disabled={loading}
                onSelect={(c) =>
                  void onPickOption("pick_destination", c.packageSlug, c.inquiryName || c.title)
                }
              />
            ) : null}

            {question ? (
              <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                <p className="text-sm font-medium text-ocean">{question.prompt}</p>
                <div className="mt-2 flex flex-col gap-2">
                  {question.options.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={loading}
                      onClick={() => onPickOption(question.id, opt.value, opt.label)}
                      className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-left text-sm text-ocean transition-colors hover:border-coral disabled:opacity-50"
                    >
                      <span className="font-medium">{opt.label}</span>
                      {opt.description ? (
                        <span className="mt-0.5 block text-xs text-slate-500">{opt.description}</span>
                      ) : null}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            {loading ? (
              <p className="text-sm text-slate-500" aria-live="polite">Thinking…</p>
            ) : null}
            {error ? (
              <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
                {error}
              </p>
            ) : null}
            <div ref={bottomRef} />
          </div>

          <form
            onSubmit={onSubmitMessage}
            className="flex gap-2 border-t border-slate-100 bg-white p-3"
          >
            <input
              className="w-full rounded-full border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-ocean focus:border-coral focus:outline-none"
              placeholder="Ask Ternigo…"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={loading}
              aria-label="Message"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="shrink-0 rounded-full bg-coral px-5 py-3 text-sm font-semibold text-white disabled:opacity-50"
            >
              Send
            </button>
          </form>
        </section>

        <section className="relative min-h-[40%] flex-1 lg:min-h-0">
          <PlannerMap
            candidates={mapCandidates}
            highlightedPackageSlug={highlightedSlug}
            onSelectPackage={(slug) => {
              setHighlightedSlug(slug);
              void runTurn({ answer: { questionId: "pick_destination", value: slug } });
            }}
          />

          {showPlanPanel && (planDays.length > 0 || composingPlan) ? (
            <div
              ref={planPanelRef}
              className="absolute inset-x-0 bottom-0 z-20 max-h-[55%] overflow-y-auto rounded-t-2xl border-t border-slate-200 bg-white/95 p-4 shadow-2xl backdrop-blur-md"
            >
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-semibold text-ocean">Your itinerary</h2>
                <div className="flex gap-2">
                  <button
                    type="button"
                    className="text-xs text-slate-500 hover:text-ocean"
                    onClick={() => setShowPlanPanel(false)}
                  >
                    Hide
                  </button>
                  {bookSlug ? (
                    <Link
                      href={`/book/${bookSlug}`}
                      className="rounded-full bg-ocean px-4 py-2 text-xs font-semibold text-white"
                    >
                      Book
                    </Link>
                  ) : null}
                </div>
              </div>
              {composingPlan ? (
                <p className="py-8 text-center text-sm text-slate-500">Building your itinerary…</p>
              ) : (
                <ItineraryDetailView
                  days={planDays}
                  segments={planMeta.segments}
                  route={planMeta.route}
                  tripIncludes={planMeta.tripIncludes}
                  tripExcludes={planMeta.tripExcludes}
                  packagePrice={planMeta.packagePrice}
                  durationLabel={durationLabel}
                  editable={false}
                  onChange={() => {}}
                />
              )}
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}
