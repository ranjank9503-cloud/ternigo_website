"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import type {
  ItineraryActivity,
  ItineraryDay,
  ItineraryRouteStop,
  ItinerarySegment,
} from "@/lib/api";
import type { PackagePriceBasis } from "@/lib/packageCatalogMeta";
import { activityTimeLabel } from "@/lib/itineraryMeta";
import { mediaSrc } from "@/lib/media";
import { formatInr } from "@/lib/pricing";
import { formatItineraryDate } from "@/lib/itineraryDates";
import { groupDaysBySegment } from "@/lib/itineraryTemplate";
import ItineraryBookingSidebar from "@/components/booking/ItineraryBookingSidebar";
import ItineraryTripSummaryStrip from "@/components/booking/ItineraryTripSummaryStrip";
import TripIncludesList from "@/components/booking/TripIncludesList";
import ExpandableDescription from "@/components/shared/ExpandableDescription";
import { isRichHtml } from "@/lib/richText";
import { isItineraryHotelActivity } from "@/lib/itineraryActivityKind";
import MediaGalleryModal from "@/components/booking/MediaGalleryModal";
import VirtualTourModal from "@/components/shared/VirtualTourModal";
import {
  type PropertyItineraryRef,
  resolveActivityGallery,
  resolveActivityHotelGallery,
  resolveActivityHeroImage,
  resolveActivityRoomGallery,
  resolveActivityHotelDescription,
  resolveActivityMealPlan,
  resolveActivityRoomDescription,
  resolveActivityVirtualTour,
} from "@/lib/itineraryPropertyRefs";
import {
  MEAL_TYPE_LABELS,
  formatMealInclusionSummary,
  mealInclusionLabel,
} from "@/lib/mealPlanInclusion";
import { buildItineraryTripSummary } from "@/lib/itineraryTripSummary";

type Props = {
  days: ItineraryDay[];
  segments?: ItinerarySegment[];
  route?: ItineraryRouteStop[];
  tripIncludes?: string;
  tripExcludes?: string;
  tripNotes?: string;
  packagePrice?: number;
  packagePriceBasis?: PackagePriceBasis;
  /** Agent-set quote; overrides computed total in price summary. */
  quotedTotal?: number;
  travelers?: number;
  durationLabel?: string;
  propertyRefs?: Record<string, PropertyItineraryRef>;
  onChange: (days: ItineraryDay[]) => void;
  editable?: boolean;
  onContinue?: () => void;
  continueDisabled?: boolean;
  continueLabel?: string;
  /** When set, overrides default (expanded when `editable` is false). */
  expandAllDaysInitially?: boolean;
  headingTitle?: string;
  showTripSummaryStrip?: boolean;
  showTravelersInSummary?: boolean;
  /** When false, per-person package price quotes for one guest until party is set. */
  partyPricingConfirmed?: boolean;
  /** PDF / print capture — load all images immediately (no lazy). */
  eagerLoadImages?: boolean;
  /** Shared itinerary print URL — simplified layout for PDF capture. */
  pdfExportMode?: boolean;
};

const FALLBACK_ITINERARY_IMAGE =
  "https://images.unsplash.com/photo-1488646953014-85cb44e25828?auto=format&fit=crop&q=80&w=1200";

function galleryUrls(images: string[]): string[] {
  return [...new Set(images.map((u) => mediaSrc(u)).filter((u) => u.startsWith("http")))];
}

function displayImageUrl(raw: string | undefined): string {
  const resolved = mediaSrc(raw);
  return resolved.startsWith("http") ? resolved : FALLBACK_ITINERARY_IMAGE;
}

function StayPhotoStrip({
  images,
  title,
  onOpenGallery,
  allImages,
  imageLoading = "lazy",
}: {
  images: string[];
  title: string;
  onOpenGallery: (title: string, images: string[], startIndex?: number) => void;
  allImages: string[];
  imageLoading?: "lazy" | "eager";
}) {
  const resolved = galleryUrls(images);
  const resolvedAll = galleryUrls(allImages);
  return (
    <div className="flex gap-2 overflow-x-auto pb-1">
      {resolved.slice(0, 5).map((url, i) => {
        const globalIndex = resolvedAll.indexOf(url);
        return (
          <button
            key={`${url}-${i}`}
            type="button"
            onClick={() =>
              onOpenGallery(title, resolvedAll, globalIndex >= 0 ? globalIndex : i)
            }
            className="h-14 w-20 shrink-0 cursor-zoom-in overflow-hidden rounded-lg ring-1 ring-stone-200 transition hover:ring-2 hover:ring-forest/40"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url} alt="" className="h-full w-full object-cover" loading={imageLoading} />
          </button>
        );
      })}
    </div>
  );
}

function TimeSlotIcon({ slot }: { slot?: ItineraryActivity["timeSlot"] }) {
  const isEvening = slot === "evening" || slot === "noon_to_evening";
  const isFull = slot === "full_day" || slot === "morning_to_evening";
  if (isEvening) {
    return (
      <svg className="h-4 w-4 text-gold" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden>
        <path strokeWidth="1.5" d="M21 14.5A8.5 8.5 0 1111.5 5a6.5 6.5 0 109.5 9.5z" />
      </svg>
    );
  }
  if (isFull) {
    return (
      <svg className="h-4 w-4 text-gold" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden>
        <circle cx="12" cy="12" r="4" strokeWidth="1.5" />
        <path strokeWidth="1.5" d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41" />
      </svg>
    );
  }
  return (
    <svg className="h-4 w-4 text-gold" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden>
      <circle cx="12" cy="12" r="4" strokeWidth="1.5" />
      <path strokeWidth="1.5" d="M12 2v2M12 20v2M4.22 4.22l1.42 1.42" />
    </svg>
  );
}

function InclusionBadge({ activity }: { activity: ItineraryActivity }) {
  if (activity.inclusion === "optional") {
    const added = activity.selected === true;
    return (
      <span
        className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ring-1 ${
          added
            ? "bg-emerald-50 text-emerald-800 ring-emerald-200/80"
            : "bg-amber-50 text-amber-800 ring-amber-200/80"
        }`}
      >
        {added ? "Added to your trip" : "Optional add-on"}
        {!added && typeof activity.price === "number" && activity.price > 0
          ? ` · +${formatInr(activity.price)}`
          : ""}
      </span>
    );
  }
  return (
    <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-800 ring-1 ring-emerald-200/80">
      Included in your trip
    </span>
  );
}

function DaySectionHeading({ children }: { children: ReactNode }) {
  return (
    <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-stone-400">{children}</p>
  );
}

function StayOpenChevron({ className }: { className?: string }) {
  return (
    <svg
      className={className ?? "h-4 w-4 shrink-0"}
      viewBox="0 0 20 20"
      fill="currentColor"
      aria-hidden
    >
      <path
        fillRule="evenodd"
        d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z"
        clipRule="evenodd"
      />
    </svg>
  );
}

function HotelStayCard({
  activity,
  activityIndex,
  day,
  editable,
  propertyRefs,
  onToggleUpgrade,
  onOpenGallery,
  onOpenVirtualTour,
  imageLoading = "lazy",
}: {
  activity: ItineraryActivity;
  activityIndex: number;
  day: ItineraryDay;
  editable: boolean;
  propertyRefs: Record<string, PropertyItineraryRef>;
  onToggleUpgrade: (dayNumber: number, activityIndex: number, selected: boolean) => void;
  onOpenGallery: (title: string, images: string[], startIndex?: number) => void;
  onOpenVirtualTour: (title: string, url: string) => void;
  imageLoading?: "lazy" | "eager";
}) {
  const imageUrl = displayImageUrl(resolveActivityHeroImage(activity, propertyRefs) ?? activity.image);
  const hotelImages = resolveActivityHotelGallery(activity, propertyRefs);
  const roomImages = resolveActivityRoomGallery(activity, propertyRefs);
  const allImages = resolveActivityGallery(activity, propertyRefs);
  const roomPreviewRaw =
    roomImages.find((src) => displayImageUrl(src) !== imageUrl) ?? roomImages[0];
  const roomPreviewUrl = roomPreviewRaw ? displayImageUrl(roomPreviewRaw) : "";
  const tourUrl = resolveActivityVirtualTour(activity, propertyRefs);
  const hotelDescription = resolveActivityHotelDescription(activity, propertyRefs);
  const roomDescription = resolveActivityRoomDescription(activity, propertyRefs);
  const mealPlan = resolveActivityMealPlan(activity, propertyRefs);
  const mealRows = formatMealInclusionSummary(mealPlan);
  const stayHref = activity.propertySlug?.trim()
    ? `/stays/${activity.propertySlug.trim()}`
    : null;

  return (
    <article className="overflow-hidden rounded-xl border border-stone-200 bg-stone-50/50">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-stone-200/80 bg-white px-4 py-3 sm:flex-nowrap">
        <span className="shrink-0 rounded-md bg-forest/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-forest">
          Your stay
        </span>
        <div className="ml-auto flex shrink-0 items-center gap-2">
          <InclusionBadge activity={activity} />
          {stayHref ? (
            <Link
              href={stayHref}
              className="inline-flex items-center gap-0.5 rounded-lg p-1.5 text-forest ring-1 ring-transparent transition hover:bg-forest/5 hover:ring-forest/15"
              aria-label={`Open ${activity.title} property page`}
            >
              <StayOpenChevron className="h-5 w-5 text-forest/70" />
            </Link>
          ) : null}
        </div>
      </div>
      <div className="p-4">
        <div
          className={`flex flex-col gap-4 ${imageUrl || roomPreviewUrl ? "sm:flex-row sm:items-start" : ""}`}
        >
          {imageUrl || roomPreviewUrl ? (
            <div className="flex gap-2 sm:w-36 sm:shrink-0 sm:flex-col">
              {imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={imageUrl}
                  alt={activity.title}
                  className="h-32 flex-1 rounded-lg object-cover sm:h-28 sm:w-full"
                  loading={imageLoading}
                />
              ) : null}
              {roomPreviewUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={roomPreviewUrl}
                  alt={activity.roomTypeName ? `${activity.roomTypeName} room` : "Room"}
                  className="h-32 flex-1 rounded-lg object-cover sm:h-28 sm:w-full"
                  loading={imageLoading}
                />
              ) : null}
            </div>
          ) : null}
          <div className="min-w-0 flex-1">
            <h4 className="font-[family-name:var(--font-display)] text-lg font-semibold text-forest">
              {stayHref ? (
                <Link
                  href={stayHref}
                  className="group inline-flex max-w-full items-center gap-1.5 hover:text-forest/80"
                >
                  <span className="hover:underline">{activity.title}</span>
                  <StayOpenChevron className="h-4 w-4 text-forest/50 transition group-hover:translate-x-0.5 group-hover:text-forest" />
                </Link>
              ) : (
                activity.title
              )}
            </h4>
            {activity.roomTypeName || activity.stayTier ? (
              <p className="mt-0.5 text-xs font-medium text-gold">
                {activity.roomTypeName ?? activity.stayTier}
                {mealPlan ? ` · ${mealPlan}` : ""}
              </p>
            ) : null}
            {mealPlan ? (
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-stone-200/80 pt-3">
                <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                  Meals on this plan
                </span>
                {mealRows.map(({ meal, included }) => (
                  <div key={meal} className="flex items-center gap-2 text-xs text-stone-600">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${included ? "bg-emerald-500" : "bg-stone-300"}`}
                      aria-hidden
                    />
                    <span className="font-medium text-stone-700">{MEAL_TYPE_LABELS[meal]}</span>
                    <span className="text-stone-400">·</span>
                    <span>{mealInclusionLabel(included)}</span>
                  </div>
                ))}
              </div>
            ) : null}
            {hotelDescription ? (
              <ExpandableDescription
                text={hotelDescription}
                html
                className="mt-2 text-sm leading-relaxed text-stone-600"
                buttonClassName="mt-1.5 text-xs font-semibold text-forest hover:underline"
              />
            ) : null}
            {roomDescription ? (
              <div className="mt-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">Room</p>
                <ExpandableDescription
                  text={roomDescription}
                  html={isRichHtml(roomDescription)}
                  className="mt-1 text-sm leading-relaxed text-stone-600"
                  buttonClassName="mt-1.5 text-xs font-semibold text-forest hover:underline"
                />
              </div>
            ) : null}
          </div>
        </div>
        {hotelImages.length > 1 || roomImages.length > 0 ? (
          <div className="mt-4 space-y-3">
            {hotelImages.length > 1 ? (
              <div>
                {roomImages.length > 0 ? (
                  <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-stone-400">
                    Hotel
                  </p>
                ) : null}
                <StayPhotoStrip
                  images={hotelImages}
                  title={activity.title}
                  onOpenGallery={onOpenGallery}
                  allImages={allImages}
                  imageLoading={imageLoading}
                />
              </div>
            ) : null}
            {roomImages.length > 0 ? (
              <div>
                <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-stone-400">
                  {activity.roomTypeName ? activity.roomTypeName : "Room"}
                </p>
                <StayPhotoStrip
                  images={roomImages}
                  title={
                    activity.roomTypeName
                      ? `${activity.title} — ${activity.roomTypeName}`
                      : activity.title
                  }
                  onOpenGallery={onOpenGallery}
                  allImages={allImages}
                  imageLoading={imageLoading}
                />
              </div>
            ) : null}
          </div>
        ) : null}
        <div className="mt-4 flex flex-wrap gap-2">
          {activity.upgradeTitle && activity.upgradePrice && editable ? (
            <button
              type="button"
              onClick={() =>
                onToggleUpgrade(day.dayNumber, activityIndex, !activity.upgradeSelected)
              }
              className={`rounded-lg px-3 py-2 text-xs font-semibold ring-1 transition ${
                activity.upgradeSelected
                  ? "bg-forest text-white ring-forest"
                  : "bg-white text-forest ring-stone-200 hover:ring-forest/30"
              }`}
            >
              {activity.upgradeSelected ? "✓ " : ""}
              {activity.upgradeTitle}
              {typeof activity.upgradePrice === "number" && activity.upgradePrice > 0
                ? ` · +${formatInr(activity.upgradePrice)}`
                : ""}
            </button>
          ) : null}
          {allImages.length > 0 ? (
            <button
              type="button"
              onClick={() => onOpenGallery(activity.title, galleryUrls(allImages))}
              className="rounded-lg bg-white px-3 py-2 text-xs font-semibold text-stone-700 ring-1 ring-stone-200 hover:ring-forest/30"
            >
              Photos ({allImages.length})
            </button>
          ) : null}
          {tourUrl ? (
            <button
              type="button"
              onClick={() => onOpenVirtualTour(activity.title, tourUrl)}
              className="rounded-lg bg-forest px-3 py-2 text-xs font-semibold text-white ring-1 ring-forest hover:bg-forest/90"
            >
              360° virtual tour
            </button>
          ) : null}
        </div>
      </div>
    </article>
  );
}

function ActivityBlock({
  activity,
  activityIndex,
  day,
  editable,
  onToggleAddOn,
  onSelectAddOn,
  pickingAddOn,
  onStartPickAddOn,
  optionalAddOns,
  propertyRefs,
  onOpenVirtualTour,
  imageLoading = "lazy",
}: {
  activity: ItineraryActivity;
  activityIndex: number;
  day: ItineraryDay;
  editable: boolean;
  onToggleAddOn: (dayNumber: number, activityIndex: number, selected: boolean) => void;
  onSelectAddOn: (dayNumber: number, leisureIndex: number, optionalIndex: number) => void;
  pickingAddOn: string | null;
  onStartPickAddOn: (key: string | null) => void;
  optionalAddOns: ItineraryActivity[];
  propertyRefs: Record<string, PropertyItineraryRef>;
  onOpenVirtualTour: (title: string, url: string) => void;
  imageLoading?: "lazy" | "eager";
}) {
  const timeLabel = activityTimeLabel(activity);
  const isOptional = activity.inclusion === "optional";
  const isLeisure = activity.leisure && !activity.title.trim();
  const imageUrl = displayImageUrl(resolveActivityHeroImage(activity, propertyRefs) ?? activity.image);
  const tourUrl = resolveActivityVirtualTour(activity, propertyRefs);
  const cellKey = `${day.dayNumber}-${activityIndex}`;

  if (isLeisure && editable) {
    return (
      <div className="rounded-xl border border-dashed border-stone-300 bg-stone-50/60 p-4">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-stone-500">
          <TimeSlotIcon slot={activity.timeSlot} />
          {timeLabel || "At leisure"}
        </div>
        <p className="mt-3 text-sm font-medium text-stone-600">At leisure</p>
        <button
          type="button"
          onClick={() => onStartPickAddOn(pickingAddOn === cellKey ? null : cellKey)}
          className="mt-2 text-sm font-semibold text-forest hover:underline"
        >
          + Add activity
        </button>
        {pickingAddOn === cellKey && optionalAddOns.length > 0 ? (
          <ul className="mt-3 space-y-1 border-t border-stone-200 pt-3">
            {optionalAddOns.map((opt, optIndex) => (
              <li key={optIndex}>
                <button
                  type="button"
                  onClick={() => onSelectAddOn(day.dayNumber, activityIndex, optIndex)}
                  className="text-left text-xs font-medium text-forest hover:underline"
                >
                  {opt.title || "Add-on"}
                  {typeof opt.price === "number" && opt.price > 0
                    ? ` · ${formatInr(opt.price)}`
                    : ""}
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    );
  }

  if (isLeisure) {
    return (
      <div className="rounded-xl border border-dashed border-stone-300 bg-stone-50/60 p-4">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-stone-500">
          <TimeSlotIcon slot={activity.timeSlot} />
          {timeLabel || "At leisure"}
        </div>
        <p className="mt-3 text-sm font-medium text-stone-600">At leisure</p>
      </div>
    );
  }

  return (
    <article className="rounded-xl border border-stone-200/80 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-stone-500">
          <TimeSlotIcon slot={activity.timeSlot} />
          {timeLabel}
        </div>
        <InclusionBadge activity={activity} />
      </div>
      {isOptional && editable ? (
        <label className="mt-3 flex cursor-pointer items-start gap-2">
          <input
            type="checkbox"
            checked={activity.selected === true}
            onChange={(e) => onToggleAddOn(day.dayNumber, activityIndex, e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-stone-300 text-forest focus:ring-forest/30"
          />
          <span className="text-xs text-stone-600">
            {activity.selected ? "Included in your total" : "Add this upgrade to your trip"}
          </span>
        </label>
      ) : null}
      <div className={`mt-3 flex flex-col gap-4 ${imageUrl ? "sm:flex-row" : ""}`}>
        {imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={imageUrl}
            alt={activity.title || "Activity"}
            className="h-28 w-full shrink-0 rounded-lg object-cover sm:h-24 sm:w-28"
            loading={imageLoading}
            decoding="async"
          />
        ) : null}
        <div className="min-w-0 flex-1">
          <h4 className="font-semibold text-stone-900">{activity.title}</h4>
          {activity.description ? (
            <ExpandableDescription
              text={activity.description}
              html
              className="mt-1.5 text-sm leading-relaxed text-stone-600"
              buttonClassName="mt-1.5 text-xs font-semibold text-forest hover:underline"
              lines={3}
            />
          ) : null}
          {tourUrl ? (
            <button
              type="button"
              onClick={() => onOpenVirtualTour(activity.title, tourUrl)}
              className="mt-3 rounded-lg bg-forest px-3 py-2 text-xs font-semibold text-white hover:bg-forest/90"
            >
              360° virtual tour
            </button>
          ) : null}
        </div>
      </div>
    </article>
  );
}

function DayRequests({
  day,
  onChange,
}: {
  day: ItineraryDay;
  onChange: (day: ItineraryDay) => void;
}) {
  const [draft, setDraft] = useState("");

  function addRequest() {
    const text = draft.trim();
    if (!text) return;
    onChange({ ...day, customRequests: [...day.customRequests, text] });
    setDraft("");
  }

  return (
    <div className="border-t border-stone-100 pt-4">
      <p className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
        Special request
      </p>
      {day.customRequests.length > 0 ? (
        <ul className="mb-2 mt-2 space-y-1.5">
          {day.customRequests.map((req, i) => (
            <li
              key={i}
              className="flex items-center justify-between gap-2 rounded-lg bg-stone-50 px-3 py-2 text-xs text-stone-700"
            >
              <span>{req}</span>
              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...day,
                    customRequests: day.customRequests.filter((_, j) => j !== i),
                  })
                }
                className="shrink-0 font-semibold text-coral hover:underline"
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <textarea
        rows={2}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        placeholder="e.g. Vegetarian meals, late checkout, room with a view…"
        className="mt-2 w-full resize-none rounded-xl border border-stone-200 bg-stone-50/50 px-3 py-2.5 text-sm text-stone-800 placeholder:text-stone-400 focus:border-forest/40 focus:outline-none focus:ring-2 focus:ring-forest/10"
      />
      <button
        type="button"
        onClick={addRequest}
        className="mt-2 text-xs font-semibold text-forest hover:underline"
      >
        Save request for this day
      </button>
    </div>
  );
}

export default function ItineraryDetailView({
  days,
  segments = [],
  route = [],
  tripIncludes,
  tripExcludes,
  tripNotes,
  packagePrice,
  packagePriceBasis,
  quotedTotal,
  travelers = 2,
  durationLabel,
  onChange,
  editable = true,
  onContinue,
  continueDisabled,
  continueLabel,
  propertyRefs = {},
  expandAllDaysInitially,
  headingTitle,
  showTripSummaryStrip = true,
  showTravelersInSummary,
  partyPricingConfirmed,
  eagerLoadImages = false,
  pdfExportMode = false,
}: Props) {
  const pricingPartyConfirmed = partyPricingConfirmed ?? !editable;
  const imageLoadMode = eagerLoadImages ? "eager" : "lazy";
  const [pickingAddOn, setPickingAddOn] = useState<string | null>(null);
  const [expandAll, setExpandAll] = useState(
    expandAllDaysInitially ?? pdfExportMode ?? !editable,
  );
  const [galleryModal, setGalleryModal] = useState<{
    title: string;
    images: string[];
    initialIndex?: number;
  } | null>(null);
  const [virtualTourModal, setVirtualTourModal] = useState<{ title: string; url: string } | null>(
    null,
  );
  const blocks = useMemo(() => groupDaysBySegment(days, segments), [days, segments]);
  const flatDays = useMemo(() => blocks.flatMap((b) => b.days.map((d) => d.day)), [blocks]);
  const nightCount = useMemo(() => {
    if (segments.length) {
      return segments.reduce((sum, s) => sum + s.nights, 0);
    }
    return Math.max(0, days.length - 1);
  }, [segments, days.length]);

  const previewDayLimit = editable ? 3 : flatDays.length;
  const visibleLimit =
    pdfExportMode || expandAll
      ? flatDays.length
      : Math.min(previewDayLimit, flatDays.length);
  const visibleDays = flatDays.slice(0, visibleLimit);
  const packagePriceIsPartyTotal = !editable;
  const tripSummary = useMemo(
    () =>
      buildItineraryTripSummary(days, segments, route, packagePrice, {
        packagePriceBasis,
        travelers,
        partyPricingConfirmed: pricingPartyConfirmed,
        quotedTotal,
        packagePriceIsPartyTotal,
      }),
    [
      days,
      segments,
      route,
      packagePrice,
      packagePriceBasis,
      travelers,
      pricingPartyConfirmed,
      quotedTotal,
      packagePriceIsPartyTotal,
    ],
  );
  const showTravelersInGlance = showTravelersInSummary ?? !editable;
  const pageTitle =
    headingTitle ?? (editable ? "Customise your itinerary" : "Your trip plan");
  const durationMeta = durationLabel?.trim();
  const durationRedundant =
    !!durationMeta &&
    (durationMeta.toLowerCase() === `${days.length} days` ||
      durationMeta.toLowerCase() === `${days.length} day`);

  function updateDay(dayNumber: number, updater: (day: ItineraryDay) => ItineraryDay) {
    onChange(days.map((day) => (day.dayNumber === dayNumber ? updater(day) : day)));
  }

  function toggleAddOn(dayNumber: number, activityIndex: number, selected: boolean) {
    updateDay(dayNumber, (day) => ({
      ...day,
      activities: day.activities.map((a, i) => (i === activityIndex ? { ...a, selected } : a)),
    }));
  }

  function toggleHotelUpgrade(dayNumber: number, activityIndex: number, selected: boolean) {
    updateDay(dayNumber, (day) => ({
      ...day,
      activities: day.activities.map((a, i) =>
        i === activityIndex ? { ...a, upgradeSelected: selected } : a,
      ),
    }));
  }

  function selectAddOnForLeisure(dayNumber: number, leisureIndex: number, optionalIndex: number) {
    updateDay(dayNumber, (day) => {
      const optionalIndices = day.activities
        .map((a, i) => ({ a, i }))
        .filter(({ a }) => a.inclusion === "optional")
        .map(({ i }) => i);
      const chosenIndex = optionalIndices[optionalIndex];
      if (chosenIndex === undefined) return day;

      const chosen = day.activities[chosenIndex];
      const leisure = day.activities[leisureIndex];

      return {
        ...day,
        activities: day.activities.map((a, i) => {
          if (i === leisureIndex) {
            return {
              ...chosen,
              time: leisure.time || chosen.time,
              timeSlot: leisure.timeSlot || chosen.timeSlot,
              leisure: false,
              selected: true,
            };
          }
          if (i === chosenIndex) {
            return { ...a, selected: true };
          }
          return a;
        }),
      };
    });
    setPickingAddOn(null);
  }

  return (
    <div
      data-itinerary-detail
      className={
        pdfExportMode
          ? "grid max-w-3xl gap-8"
          : "grid gap-10 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start"
      }
    >
      <div>
        <header className="mb-8">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-gold">
            {days.length} days · {nightCount} nights
            {durationMeta && !durationRedundant ? ` · ${durationMeta}` : ""}
          </p>
          <h2 className="mt-1 font-[family-name:var(--font-display)] text-3xl font-semibold text-forest sm:text-4xl">
            {pageTitle}
          </h2>
          {!editable ? (
            <p className="mt-2 max-w-xl text-sm text-stone-600">
              Everything below is part of your proposed journey — stays, experiences, and any
              upgrades you have selected.
            </p>
          ) : (
            <p className="mt-2 max-w-xl text-sm text-stone-600">
              Pick optional upgrades and add activities on leisure slots. Your total updates as you
              go.
            </p>
          )}
        </header>

        {showTripSummaryStrip ? (
          <ItineraryTripSummaryStrip
            summary={tripSummary}
            travelers={travelers}
            showTotal={
              pdfExportMode
                ? quotedTotal != null && quotedTotal > 0
                : tripSummary.tripTotal > 0
            }
            showTravelers={showTravelersInGlance}
            packagePriceBasis={packagePriceBasis}
            partyPricingConfirmed={pricingPartyConfirmed}
            usingQuotedTotal={quotedTotal != null && quotedTotal > 0}
            pdfExportMode={pdfExportMode}
          />
        ) : null}

        <div className="flex flex-col gap-8">
          {visibleDays.map((day, visibleIndex) => {
                  const showConnectorAbove = visibleIndex > 0;
                  const showConnectorBelow = visibleIndex < visibleDays.length - 1;

                  const { headline } = formatItineraryDate(day.date, day.dayNumber);
                  const included = day.activities.filter(
                    (a) => (a.inclusion ?? "included") !== "optional" && !isItineraryHotelActivity(a),
                  );
                  const stays = day.activities.filter(
                    (a) => (a.inclusion ?? "included") !== "optional" && isItineraryHotelActivity(a),
                  );
                  const optionalAddOns = day.activities.filter((a) => a.inclusion === "optional");
                  const optionalInGrid = optionalAddOns.filter((a) => !a.leisure || a.title.trim());
                  const dayHero = day.image ? displayImageUrl(day.image) : "";
                  const dayGalleryImages = galleryUrls(
                    [day.image, ...(day.gallery ?? [])].filter(Boolean) as string[],
                  );

                  const timelinePad = dayHero ? "pt-0" : "pt-4";

                  return (
                    <div
                      key={day.dayNumber}
                      className="scroll-mt-32 grid gap-4 sm:grid-cols-[2.75rem_minmax(0,1fr)] sm:items-start sm:gap-x-4"
                    >
                      <div
                        className={`hidden sm:flex flex-col items-center ${timelinePad}`}
                        aria-hidden
                      >
                        {showConnectorAbove ? (
                          <div className="mb-2 h-8 w-px shrink-0 bg-stone-300" />
                        ) : null}
                        <span className="z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-forest bg-cream text-xs font-bold text-forest">
                          {String(day.dayNumber).padStart(2, "0")}
                        </span>
                        {showConnectorBelow ? (
                          <div className="mt-2 min-h-8 w-px flex-1 bg-stone-300" />
                        ) : null}
                      </div>

                      <article className="min-w-0 overflow-hidden rounded-2xl border border-stone-200/90 bg-white shadow-md shadow-stone-200/40">
                        {dayHero ? (
                          <div className="relative h-40 w-full sm:h-48">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={dayHero}
                              alt=""
                              className="h-full w-full object-cover"
                              loading={imageLoadMode}
                            />
                            {dayGalleryImages.length > 1 ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setGalleryModal({ title: day.title, images: dayGalleryImages })
                                }
                                className="absolute bottom-3 right-3 rounded-lg bg-white/95 px-3 py-1.5 text-xs font-semibold text-forest shadow-sm"
                              >
                                View gallery
                              </button>
                            ) : null}
                          </div>
                        ) : null}

                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 bg-stone-50/80 px-5 py-4">
                          <div className="min-w-0">
                            <span
                              className="mb-2 inline-flex h-8 w-8 items-center justify-center rounded-full border-2 border-forest bg-cream text-[11px] font-bold text-forest sm:hidden"
                              aria-hidden
                            >
                              {String(day.dayNumber).padStart(2, "0")}
                            </span>
                            <p className="text-sm font-medium text-stone-600">{headline}</p>
                            <h3 className="font-[family-name:var(--font-display)] text-xl font-semibold text-forest">
                              {day.title}
                            </h3>
                            {day.summary ? (
                              <ExpandableDescription
                                text={day.summary}
                                html={isRichHtml(day.summary)}
                                className="mt-1 text-sm text-stone-500"
                                buttonClassName="mt-1 text-xs font-semibold text-forest hover:underline"
                                lines={2}
                              />
                            ) : null}
                          </div>
                          {!dayHero && dayGalleryImages.length > 0 ? (
                            <button
                              type="button"
                              onClick={() =>
                                setGalleryModal({ title: day.title, images: dayGalleryImages })
                              }
                              className="text-xs font-semibold text-forest hover:underline"
                            >
                              View gallery
                            </button>
                          ) : null}
                        </div>

                        <div className="space-y-4 p-5">
                          {stays.length > 0 ? (
                            <DaySectionHeading>Where you&apos;ll stay</DaySectionHeading>
                          ) : null}
                          {stays.map((activity) => {
                            const actIndex = day.activities.indexOf(activity);
                            return (
                              <HotelStayCard
                                key={`${day.dayNumber}-stay-${actIndex}`}
                                activity={activity}
                                activityIndex={actIndex}
                                day={day}
                                editable={editable}
                                propertyRefs={propertyRefs}
                                onToggleUpgrade={toggleHotelUpgrade}
                                onOpenGallery={(title, images, initialIndex) =>
                                  setGalleryModal({ title, images, initialIndex })
                                }
                                onOpenVirtualTour={(title, url) =>
                                  setVirtualTourModal({ title, url })
                                }
                                imageLoading={imageLoadMode}
                              />
                            );
                          })}

                          {included.length > 0 ? (
                            <DaySectionHeading>Included experiences</DaySectionHeading>
                          ) : null}
                          {included.map((activity) => {
                            const actIndex = day.activities.indexOf(activity);
                            return (
                              <ActivityBlock
                                key={`${day.dayNumber}-inc-${actIndex}`}
                                activity={activity}
                                activityIndex={actIndex}
                                day={day}
                                editable={editable}
                                onToggleAddOn={toggleAddOn}
                                onSelectAddOn={selectAddOnForLeisure}
                                pickingAddOn={pickingAddOn}
                                onStartPickAddOn={setPickingAddOn}
                                optionalAddOns={optionalAddOns}
                                propertyRefs={propertyRefs}
                                onOpenVirtualTour={(title, url) =>
                                  setVirtualTourModal({ title, url })
                                }
                                imageLoading={imageLoadMode}
                              />
                            );
                          })}

                          {optionalInGrid.length > 0 ? (
                            <DaySectionHeading>Upgrades &amp; extras</DaySectionHeading>
                          ) : null}
                          {optionalInGrid.map((activity) => {
                            const actIndex = day.activities.indexOf(activity);
                            return (
                              <ActivityBlock
                                key={`${day.dayNumber}-opt-${actIndex}`}
                                activity={activity}
                                activityIndex={actIndex}
                                day={day}
                                editable={editable}
                                onToggleAddOn={toggleAddOn}
                                onSelectAddOn={selectAddOnForLeisure}
                                pickingAddOn={pickingAddOn}
                                onStartPickAddOn={setPickingAddOn}
                                optionalAddOns={optionalAddOns}
                                propertyRefs={propertyRefs}
                                onOpenVirtualTour={(title, url) =>
                                  setVirtualTourModal({ title, url })
                                }
                                imageLoading={imageLoadMode}
                              />
                            );
                          })}

                          {editable ? (
                            <DayRequests
                              day={day}
                              onChange={(d) => updateDay(day.dayNumber, () => d)}
                            />
                          ) : null}
                        </div>
                      </article>
                    </div>
                  );
          })}
        </div>

        {!pdfExportMode && !expandAll && flatDays.length > previewDayLimit ? (
          <button
            type="button"
            onClick={() => setExpandAll(true)}
            className="mt-8 text-sm font-semibold text-forest underline-offset-4 hover:underline"
          >
            Show all {flatDays.length} days
          </button>
        ) : null}

        {tripIncludes?.trim() ? (
          <div className="mt-8 rounded-2xl border border-emerald-100 bg-emerald-50/50 px-5 py-4">
            <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-900">
              Your trip includes
            </p>
            <div className="mt-2">
              <TripIncludesList
                text={tripIncludes}
                itemClassName="text-sm leading-relaxed text-stone-700"
              />
            </div>
          </div>
        ) : null}

        {tripExcludes?.trim() ? (
          <div className="mt-4 rounded-2xl border border-amber-100 bg-amber-50/50 px-5 py-4">
            <p className="text-[10px] font-bold uppercase tracking-wider text-amber-900">
              Exclusions
            </p>
            <div className="mt-2">
              <TripIncludesList
                text={tripExcludes}
                itemClassName="text-sm leading-relaxed text-stone-700"
              />
            </div>
          </div>
        ) : null}

        {tripNotes?.trim() ? (
          <div className="mt-4 rounded-2xl border border-stone-200/90 bg-stone-50/80 px-5 py-4">
            <p className="text-[10px] font-bold uppercase tracking-wider text-stone-600">
              Additional notes
            </p>
            <ExpandableDescription
              text={tripNotes.trim()}
              html={isRichHtml(tripNotes)}
              className="mt-2 text-sm leading-relaxed text-stone-700"
              buttonClassName="mt-1.5 text-xs font-semibold text-forest hover:underline"
            />
          </div>
        ) : null}
      </div>

      {!pdfExportMode ? (
        <ItineraryBookingSidebar
          route={route}
          packagePrice={packagePrice}
          packageUnitPrice={packagePrice}
          packagePriceBasis={packagePriceBasis}
          partyPricingConfirmed={pricingPartyConfirmed}
          packagePriceIsPartyTotal={packagePriceIsPartyTotal}
          quotedTotal={quotedTotal}
          quoteOnly={false}
          days={days}
          travelers={travelers}
          onContinue={onContinue}
          continueDisabled={continueDisabled}
          continueLabel={continueLabel}
        />
      ) : null}

      <MediaGalleryModal
        title={galleryModal?.title ?? "Gallery"}
        images={galleryModal?.images ?? []}
        initialIndex={galleryModal?.initialIndex ?? 0}
        open={galleryModal !== null}
        onClose={() => setGalleryModal(null)}
      />
      <VirtualTourModal
        title={virtualTourModal?.title ?? "Virtual tour"}
        tourUrl={virtualTourModal?.url ?? ""}
        open={virtualTourModal !== null}
        onClose={() => setVirtualTourModal(null)}
      />
    </div>
  );
}
