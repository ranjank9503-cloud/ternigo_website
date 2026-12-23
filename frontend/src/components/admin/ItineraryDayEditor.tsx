"use client";

import AdminConfirmDialog from "@/components/admin/AdminConfirmDialog";
import AdminRichTextField from "@/components/admin/AdminRichTextField";
import AdminImageUpload from "@/components/admin/AdminImageUpload";
import LibraryItemPicker from "@/components/admin/LibraryItemPicker";
import type {
  ItineraryLibraryItem,
  ItineraryTemplateDay,
  PropertyProfile,
} from "@/lib/adminApi";
import AdminTimeField from "@/components/admin/AdminTimeField";
import MealPlanPicker from "@/components/admin/MealPlanPicker";
import { defaultStayFieldsFromLibraryHotel, stayPatchForRoomSelection } from "@/lib/mealPlanPicker";
import { roomOptionsForHotelActivity } from "@/lib/hotelStayOptions";
import type {
  ItineraryActivity,
  ItineraryInclusion,
  ItineraryLibraryItemType,
  ItineraryMealType,
  ItinerarySegment,
  ItineraryTimeSlot,
} from "@/lib/api";
import { isItineraryHotelActivity } from "@/lib/itineraryActivityKind";
import { inferTimeSlotFromLabel } from "@/lib/timeSlotInfer";
import {
  LIBRARY_TYPE_LABELS,
  MEAL_TYPE_LABELS,
  TIME_SLOT_LABELS,
  libraryItemForHotelPicker,
  libraryItemForIncludedPicker,
  libraryItemForOptionalPicker,
} from "@/lib/itineraryMeta";
import { reorderActivitiesByIndices } from "@/lib/reorderActivities";
import { mediaSrc } from "@/lib/media";
import { useState } from "react";

type Props = {
  days: ItineraryTemplateDay[];
  onChange: (days: ItineraryTemplateDay[]) => void;
  library: ItineraryLibraryItem[];
  /** Shown in library picker empty state (e.g. thailand). */
  libraryDestinationSlug?: string;
  propertyProfiles?: PropertyProfile[];
  heading?: string;
  mediaSegment?: string;
  segments?: ItinerarySegment[];
};

export function emptyActivity(inclusion: ItineraryInclusion): ItineraryActivity {
  return { time: "Morning", title: "", inclusion };
}

export function activityFromLibrary(item: ItineraryLibraryItem): ItineraryActivity {
  const time = item.defaultTime || "Morning";
  const timeSlot = item.defaultTimeSlot ?? inferTimeSlotFromLabel(time);
  return {
    time,
    ...(timeSlot ? { timeSlot } : {}),
    title: item.name,
    description: item.description,
    inclusion: item.inclusion ?? "included",
    itemType: item.type,
    ...(item.mealType ? { mealType: item.mealType } : {}),
    ...(item.imageUrl ? { image: item.imageUrl } : {}),
    ...(item.gallery?.length ? { gallery: [...item.gallery] } : {}),
    ...(item.price !== undefined ? { price: item.price } : {}),
    ...(item.activityDetails ? { activityDetails: item.activityDetails } : {}),
    ...(item.type === "hotel"
      ? {
          ...(item.propertySlug ? { propertySlug: item.propertySlug } : {}),
          ...(item.virtualTourUrl ? { virtualTourUrl: item.virtualTourUrl } : {}),
          ...(item.stayTier ? { stayTier: item.stayTier } : {}),
          ...(item.upgradeTitle ? { upgradeTitle: item.upgradeTitle } : {}),
          ...(item.upgradePrice !== undefined ? { upgradePrice: item.upgradePrice } : {}),
          ...defaultStayFieldsFromLibraryHotel(item),
        }
      : {}),
  };
}

function isHotelActivity(activity: ItineraryActivity) {
  return isItineraryHotelActivity(activity);
}

function DragHandle({
  label,
  onDragStart,
  onDragEnd,
}: {
  label: string;
  onDragStart: (e: React.DragEvent) => void;
  onDragEnd?: () => void;
}) {
  return (
    <span
      draggable
      aria-label={label}
      title="Drag to reorder"
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      className="cursor-grab touch-none select-none rounded px-1 py-0.5 text-sm leading-none text-slate-400 hover:bg-slate-100 active:cursor-grabbing"
    >
      ⋮⋮
    </span>
  );
}

function HotelStayRoomFields({
  activity,
  library,
  propertyProfiles,
  onUpdate,
}: {
  activity: ItineraryActivity;
  library: ItineraryLibraryItem[];
  propertyProfiles: PropertyProfile[];
  onUpdate: (patch: Partial<ItineraryActivity>) => void;
}) {
  const rooms = roomOptionsForHotelActivity(activity, library, propertyProfiles);

  return (
    <>
      <label className="block text-xs text-slate-500">
        Room type
        <select
          value={activity.roomTypeName ?? ""}
          onChange={(e) => {
            const roomTypeName = e.target.value || undefined;
            onUpdate(stayPatchForRoomSelection(roomTypeName, rooms, activity));
          }}
          className="mt-0.5 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-sm"
        >
          <option value="">Select room category</option>
          {rooms.map((room) => (
            <option key={room.name} value={room.name}>
              {room.name}
              {room.tentativePrice !== undefined ? ` · ₹${room.tentativePrice}` : ""}
            </option>
          ))}
        </select>
      </label>
      <MealPlanPicker
        rooms={rooms}
        roomTypeName={activity.roomTypeName}
        value={activity.mealPlan}
        onChange={(mealPlan) => onUpdate({ mealPlan })}
        hint="Pick any standard plan. Dashed options are not configured on the room at the hotel."
      />
      <AdminRichTextField
        compact
        className="sm:col-span-2"
        modalTitle="Room description"
        label="Room description (shown on customer itinerary)"
        value={activity.roomDescription ?? ""}
        onChange={(roomDescription) =>
          onUpdate({ roomDescription: roomDescription.trim() || undefined })
        }
        placeholder={
          activity.roomTypeName
            ? "Filled from hotel profile when you pick a room — edit to override."
            : "Select a room type or enter manually."
        }
      />
      <label className="block text-xs text-slate-500">
        Included stay price (INR)
        <input
          type="number"
          min={0}
          value={activity.stayPrice ?? ""}
          onChange={(e) =>
            onUpdate({
              stayPrice: e.target.value ? Number(e.target.value) : undefined,
            })
          }
          placeholder="Used when package price is summed from itinerary"
          className="mt-0.5 w-full max-w-xs rounded-lg border border-slate-200 px-2 py-1.5 text-sm"
        />
      </label>
    </>
  );
}

function ActivityEditorFields({
  activity,
  actIndex,
  dayIndex,
  onUpdate,
  onRemove,
  onDuplicate,
  mediaSegment,
  showPrice,
  library,
  propertyProfiles,
}: {
  activity: ItineraryActivity;
  actIndex: number;
  dayIndex: number;
  onUpdate: (patch: Partial<ItineraryActivity>) => void;
  onRemove: () => void;
  onDuplicate?: () => void;
  mediaSegment?: string;
  showPrice?: boolean;
  library: ItineraryLibraryItem[];
  propertyProfiles: PropertyProfile[];
}) {
  return (
    <div className="space-y-2 border-t border-slate-100 pt-3">
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-[14rem] flex-1">
          <AdminTimeField
            compact
            time={activity.time}
            timeSlot={activity.timeSlot}
            onChange={(patch) => onUpdate(patch)}
          />
        </div>
        <label className="flex items-center gap-2 pb-1 text-xs text-slate-600">
          <input
            type="checkbox"
            checked={activity.leisure === true}
            onChange={(e) =>
              onUpdate({
                leisure: e.target.checked,
                ...(e.target.checked ? { title: "" } : {}),
              })
            }
          />
          Leisure slot
        </label>
      </div>
      {!activity.leisure ? (
        <>
          <label className="block text-xs text-slate-500">
            Title
            <input
              value={activity.title}
              onChange={(e) => onUpdate({ title: e.target.value })}
              className="mt-0.5 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-sm"
            />
          </label>
          <AdminRichTextField
            compact
            modalTitle="Activity description"
            label="Description"
            value={activity.description ?? ""}
            onChange={(description) => onUpdate({ description })}
            placeholder="Tour details, exclusions, inclusions…"
          />
          <label className="block text-xs text-slate-500 sm:col-span-2">
            Virtual tour URL (360°)
            <input
              type="url"
              value={activity.virtualTourUrl ?? ""}
              onChange={(e) =>
                onUpdate({ virtualTourUrl: e.target.value.trim() || undefined })
              }
              className="mt-0.5 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-sm"
              placeholder="https://geckodigital.co/vt/…"
            />
          </label>
          <label className="block text-xs text-slate-500">
            Item type
            <select
              value={activity.itemType ?? ""}
              onChange={(e) =>
                onUpdate({
                  itemType: (e.target.value || undefined) as ItineraryLibraryItemType | undefined,
                })
              }
              className="mt-0.5 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-sm"
            >
              <option value="">Activity / general</option>
              {Object.entries(LIBRARY_TYPE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          {activity.itemType === "hotel" ? (
            <>
              <HotelStayRoomFields
                activity={activity}
                library={library}
                propertyProfiles={propertyProfiles}
                onUpdate={onUpdate}
              />
              <label className="block text-xs text-slate-500">
                Stay tier label
                <input
                  value={activity.stayTier ?? ""}
                  onChange={(e) => onUpdate({ stayTier: e.target.value })}
                  placeholder="e.g. 5-Star Luxury"
                  className="mt-0.5 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-sm"
                />
              </label>
              <label className="block text-xs text-slate-500">
                Upgrade option title
                <input
                  value={activity.upgradeTitle ?? ""}
                  onChange={(e) => onUpdate({ upgradeTitle: e.target.value })}
                  placeholder="e.g. Upgrade to Sky Villa"
                  className="mt-0.5 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-sm"
                />
              </label>
              <label className="block text-xs text-slate-500">
                Upgrade price (INR)
                <input
                  type="number"
                  min={0}
                  value={activity.upgradePrice ?? ""}
                  onChange={(e) =>
                    onUpdate({
                      upgradePrice: e.target.value ? Number(e.target.value) : undefined,
                    })
                  }
                  className="mt-0.5 w-full max-w-xs rounded-lg border border-slate-200 px-2 py-1.5 text-sm"
                />
              </label>
              {mediaSegment ? (
                <AdminImageUpload
                  label="Add stay gallery photo"
                  segment={`${mediaSegment}/day-${dayIndex + 1}-stay-${actIndex + 1}`}
                  value=""
                  onChange={(key) =>
                    onUpdate({
                      gallery: [...(activity.gallery ?? []), key],
                    })
                  }
                  compact
                />
              ) : null}
              {(activity.gallery ?? []).length > 0 ? (
                <ul className="space-y-1 text-xs text-slate-600">
                  {(activity.gallery ?? []).map((url, gi) => (
                    <li key={gi} className="flex items-center justify-between gap-2">
                      <span className="truncate">{url}</span>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdate({
                            gallery: (activity.gallery ?? []).filter((_, j) => j !== gi),
                          })
                        }
                        className="text-red-600 hover:underline"
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </>
          ) : null}
          {!isHotelActivity(activity) &&
          (activity.itemType === "restaurant" || activity.mealType) ? (
            <div>
              <p className="text-xs font-medium text-slate-600">Meal slot</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onUpdate({ mealType: undefined })}
                  className={`rounded-full border px-3 py-1 text-xs font-medium ${
                    !activity.mealType
                      ? "border-slate-400 bg-slate-100 text-slate-700"
                      : "border-slate-200 bg-white text-slate-500"
                  }`}
                >
                  Not a meal
                </button>
                {Object.entries(MEAL_TYPE_LABELS).map(([value, label]) => {
                  const selected = activity.mealType === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      onClick={() =>
                        onUpdate({ mealType: value as ItineraryMealType, itemType: "restaurant" })
                      }
                      className={`rounded-full border px-3 py-1 text-xs font-medium ${
                        selected
                          ? "border-coral bg-coral/10 text-ocean"
                          : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : !isHotelActivity(activity) ? (
            <label className="block text-xs text-slate-500">
              Meal type (optional)
              <select
                value={activity.mealType ?? ""}
                onChange={(e) =>
                  onUpdate({
                    mealType: (e.target.value || undefined) as ItineraryMealType | undefined,
                  })
                }
                className="mt-0.5 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-sm"
              >
                <option value="">Not a meal</option>
                {Object.entries(MEAL_TYPE_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          {showPrice ? (
            <label className="block text-xs text-slate-500">
              Add-on price (INR)
              <input
                type="number"
                min={0}
                step={1}
                value={activity.price ?? ""}
                onChange={(e) =>
                  onUpdate({
                    price: e.target.value ? Number(e.target.value) : undefined,
                  })
                }
                placeholder="e.g. 4500"
                className="mt-0.5 w-full max-w-xs rounded-lg border border-slate-200 px-2 py-1.5 text-sm"
              />
            </label>
          ) : null}
          {mediaSegment ? (
            <AdminImageUpload
              label="Activity photo"
              segment={`${mediaSegment}/day-${dayIndex + 1}-act-${actIndex + 1}`}
              value={activity.image ?? ""}
              onChange={(key) => onUpdate({ image: key })}
              onClear={() => onUpdate({ image: "" })}
              compact
            />
          ) : null}
        </>
      ) : null}
      <div className="flex flex-wrap gap-3">
        {onDuplicate ? (
          <button type="button" onClick={onDuplicate} className="text-xs text-sky-800 hover:underline">
            Duplicate item
          </button>
        ) : null}
        <button type="button" onClick={onRemove} className="text-xs text-red-600 hover:underline">
          Remove item
        </button>
      </div>
    </div>
  );
}

function ActivityBlock({
  title,
  hint,
  blockId,
  activities,
  dayIndex,
  onUpdate,
  onRemove,
  onDuplicate,
  onReorder,
  library,
  libraryFilter,
  addCustomLabel,
  pickLabel,
  onAddCustom,
  onAddFromLibrary,
  mediaSegment,
  onAddLeisureSlot,
  showPrice,
  accentClass,
  propertyProfiles,
  expandedActivityKey,
  onExpandedActivityKeyChange,
  libraryDestinationSlug,
}: {
  title: string;
  hint: string;
  blockId: string;
  activities: { activity: ItineraryActivity; actIndex: number }[];
  dayIndex: number;
  onUpdate: (actIndex: number, patch: Partial<ItineraryActivity>) => void;
  onRemove: (actIndex: number) => void;
  onDuplicate: (actIndex: number) => void;
  onReorder?: (fromDisplay: number, toDisplay: number) => void;
  library: ItineraryLibraryItem[];
  libraryFilter: (item: ItineraryLibraryItem) => boolean;
  addCustomLabel: string;
  pickLabel: string;
  onAddCustom: () => void;
  onAddFromLibrary: (item: ItineraryLibraryItem) => void;
  mediaSegment?: string;
  onAddLeisureSlot?: () => void;
  showPrice?: boolean;
  accentClass?: string;
  propertyProfiles: PropertyProfile[];
  expandedActivityKey: string | null;
  onExpandedActivityKeyChange: (key: string | null) => void;
  libraryDestinationSlug?: string;
}) {
  const filtered = library.filter(libraryFilter);
  const [dropDisplayIndex, setDropDisplayIndex] = useState<number | null>(null);
  const dragMime = `application/x-ternigo-act-${dayIndex}-${blockId}`;

  return (
    <div className={`rounded-xl border p-3 ${accentClass ?? "border-slate-100 bg-slate-50/50"}`}>
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{title}</p>
      <p className="mt-0.5 text-[11px] text-slate-500">
        {hint}
        {onReorder ? " Drag ⋮⋮ to reorder." : ""}
      </p>
      <div className="mt-3 space-y-2">
        {activities.length === 0 ? (
          <p className="text-xs text-slate-400">None yet.</p>
        ) : (
          activities.map(({ activity, actIndex }, displayIndex) => {
            const label = activity.leisure
              ? "At leisure"
              : activity.title.trim() || "Untitled activity";
            const thumb = mediaSrc(activity.image);
            const rowKey = `${dayIndex}:${actIndex}`;
            const isOpen = expandedActivityKey === rowKey;
            return (
              <div
                key={rowKey}
                id={`activity-row-${dayIndex}-${actIndex}`}
                onDragOver={(e) => {
                  if (!onReorder) return;
                  e.preventDefault();
                  setDropDisplayIndex(displayIndex);
                }}
                onDragLeave={() => setDropDisplayIndex(null)}
                onDrop={(e) => {
                  if (!onReorder) return;
                  e.preventDefault();
                  const from = Number(e.dataTransfer.getData(dragMime));
                  setDropDisplayIndex(null);
                  if (!Number.isNaN(from)) onReorder(from, displayIndex);
                }}
                className={`rounded-xl border bg-white ${
                  dropDisplayIndex === displayIndex
                    ? "border-forest ring-2 ring-forest/20"
                    : isOpen
                      ? "border-forest/40 shadow-sm"
                      : "border-slate-200"
                }`}
              >
                <div className="flex items-center gap-2 px-3 py-2.5">
                  {onReorder ? (
                    <DragHandle
                      label={`Reorder ${label}`}
                      onDragStart={(e) => {
                        e.dataTransfer.setData(dragMime, String(displayIndex));
                        e.dataTransfer.effectAllowed = "move";
                      }}
                      onDragEnd={() => setDropDisplayIndex(null)}
                    />
                  ) : null}
                  {thumb ? (
                    <div
                      className="h-10 w-10 shrink-0 rounded-lg bg-cover bg-center"
                      style={{ backgroundImage: `url(${thumb})` }}
                    />
                  ) : (
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-[10px] font-semibold text-slate-500">
                      {activity.time?.slice(0, 2) || "•"}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      onExpandedActivityKeyChange(isOpen ? null : rowKey)
                    }
                    className="min-w-0 flex-1 text-left"
                  >
                    <p className="truncate text-sm font-medium text-ocean">{label}</p>
                    <p className="truncate text-xs text-slate-500">
                      {activity.time}
                      {activity.mealType ? ` · ${MEAL_TYPE_LABELS[activity.mealType]}` : ""}
                      {showPrice && activity.price ? ` · ₹${activity.price}` : ""}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onExpandedActivityKeyChange(isOpen ? null : rowKey)
                    }
                    className="shrink-0 rounded-lg px-2 py-1 text-xs font-semibold text-sky-800 hover:bg-sky-50"
                  >
                    {isOpen ? "Close" : "Edit"}
                  </button>
                </div>
                {isOpen ? (
                  <div className="px-3 pb-3">
                    <ActivityEditorFields
                      activity={activity}
                      actIndex={actIndex}
                      dayIndex={dayIndex}
                      onUpdate={(patch) => onUpdate(actIndex, patch)}
                      onRemove={() => onRemove(actIndex)}
                      onDuplicate={() => onDuplicate(actIndex)}
                      mediaSegment={mediaSegment}
                      showPrice={showPrice}
                      library={library}
                      propertyProfiles={propertyProfiles}
                    />
                  </div>
                ) : null}
              </div>
            );
          })
        )}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
        <button
          type="button"
          onClick={onAddCustom}
          className="rounded-lg border border-dashed border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-white"
        >
          {addCustomLabel}
        </button>
        {onAddLeisureSlot ? (
          <button
            type="button"
            onClick={onAddLeisureSlot}
            className="text-xs font-medium text-amber-800 hover:underline"
          >
            + Leisure slot
          </button>
        ) : null}
        <LibraryItemPicker
          items={filtered}
          label={pickLabel}
          destinationSlug={libraryDestinationSlug}
          onPick={onAddFromLibrary}
        />
      </div>
    </div>
  );
}

export default function ItineraryDayEditor({
  days,
  onChange,
  library,
  libraryDestinationSlug,
  propertyProfiles = [],
  heading,
  mediaSegment = "itinerary/days",
  segments = [],
}: Props) {
  const [dragDayIndex, setDragDayIndex] = useState<number | null>(null);
  const [dropDayIndex, setDropDayIndex] = useState<number | null>(null);
  const [expandedActivityKey, setExpandedActivityKey] = useState<string | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<{
    title: string;
    message: string;
    onConfirm: () => void;
  } | null>(null);
  const dayDragMime = "application/x-ternigo-day";

  function openActivityEditor(dayIndex: number, actIndex: number) {
    const key = `${dayIndex}:${actIndex}`;
    setExpandedActivityKey(key);
    requestAnimationFrame(() => {
      document
        .getElementById(`activity-row-${dayIndex}-${actIndex}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }

  function updateDay(index: number, patch: Partial<ItineraryTemplateDay>) {
    onChange(days.map((d, i) => (i === index ? { ...d, ...patch } : d)));
  }

  function addDay() {
    onChange([
      ...days,
      {
        title: "New day",
        summary: "",
        activities: [emptyActivity("included")],
      },
    ]);
  }

  function duplicateDay(index: number) {
    const source = days[index];
    const clone: ItineraryTemplateDay = {
      ...source,
      title: source.title.trim() ? `${source.title} (copy)` : "New day (copy)",
      activities: source.activities.map((a) => ({ ...a })),
      gallery: source.gallery ? [...source.gallery] : undefined,
    };
    const next = [...days];
    next.splice(index + 1, 0, clone);
    onChange(next);
  }

  function removeDay(index: number) {
    const day = days[index];
    setPendingConfirm({
      title: "Remove day?",
      message: `Remove Day ${index + 1} (“${day.title || "Untitled"}”)? This cannot be undone.`,
      onConfirm: () => {
        setExpandedActivityKey(null);
        onChange(days.filter((_, i) => i !== index));
        setPendingConfirm(null);
      },
    });
  }

  function moveDay(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= days.length) return;
    reorderDays(index, target);
  }

  function reorderDays(from: number, to: number) {
    if (from === to || from < 0 || to < 0 || from >= days.length || to >= days.length) return;
    const next = [...days];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    onChange(next);
  }

  function addActivity(dayIndex: number, activity: ItineraryActivity) {
    const day = days[dayIndex];
    updateDay(dayIndex, { activities: [...day.activities, activity] });
  }

  function updateActivity(dayIndex: number, actIndex: number, patch: Partial<ItineraryActivity>) {
    const day = days[dayIndex];
    const activities = day.activities.map((a, i) => (i === actIndex ? { ...a, ...patch } : a));
    updateDay(dayIndex, { activities });
  }

  function removeActivity(dayIndex: number, actIndex: number) {
    const day = days[dayIndex];
    const activity = day.activities[actIndex];
    const label = activity?.leisure
      ? "At leisure"
      : activity?.title?.trim() || "this activity";
    setPendingConfirm({
      title: "Remove from itinerary?",
      message: `Remove “${label}” from Day ${dayIndex + 1}?`,
      onConfirm: () => {
        const key = `${dayIndex}:${actIndex}`;
        if (expandedActivityKey === key) {
          setExpandedActivityKey(null);
        }
        updateDay(dayIndex, {
          activities: day.activities.filter((_, i) => i !== actIndex),
        });
        setPendingConfirm(null);
      },
    });
  }

  function reorderActivitiesInBlock(
    dayIndex: number,
    actIndices: number[],
    fromDisplay: number,
    toDisplay: number,
  ) {
    const day = days[dayIndex];
    const activities = reorderActivitiesByIndices(
      day.activities,
      actIndices,
      fromDisplay,
      toDisplay,
    );
    updateDay(dayIndex, { activities });
  }

  function duplicateActivity(dayIndex: number, actIndex: number) {
    const day = days[dayIndex];
    const source = day.activities[actIndex];
    if (!source) return;
    const copy: ItineraryActivity = {
      ...source,
      gallery: source.gallery ? [...source.gallery] : undefined,
      activityDetails: source.activityDetails ? { ...source.activityDetails } : undefined,
    };
    const activities = [...day.activities];
    activities.splice(actIndex + 1, 0, copy);
    updateDay(dayIndex, { activities });
  }

  function activitiesFor(day: ItineraryTemplateDay, inclusion: ItineraryInclusion) {
    return day.activities
      .map((activity, actIndex) => ({ activity, actIndex }))
      .filter(({ activity }) => (activity.inclusion ?? "included") === inclusion);
  }

  function includedNonHotels(day: ItineraryTemplateDay) {
    return activitiesFor(day, "included").filter(({ activity }) => !isHotelActivity(activity));
  }

  function hotelsOnDay(day: ItineraryTemplateDay) {
    return activitiesFor(day, "included").filter(({ activity }) => isHotelActivity(activity));
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-xl font-semibold text-ocean">
            {heading ?? "Build your itinerary"}
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            Drag days or use arrows · drag ⋮⋮ on activities to set order · expand a slot to edit
          </p>
        </div>
      </div>

      {days.length === 0 ? (
        <p className="mt-6 rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">
          No days yet. Add days to define the default trip plan for this package.
        </p>
      ) : null}

      <div className="relative mt-6 space-y-8">
        {days.length > 0 ? (
          <div
            className="pointer-events-none absolute left-[1.125rem] top-4 bottom-4 w-px bg-slate-200"
            aria-hidden
          />
        ) : null}

        {days.map((day, dayIndex) => {
          const hotels = hotelsOnDay(day);
          const dayImage = mediaSrc(day.image);
          return (
            <div
              key={dayIndex}
              className="relative flex gap-4 md:gap-5"
              onDragOver={(e) => {
                e.preventDefault();
                setDropDayIndex(dayIndex);
              }}
              onDragLeave={() => setDropDayIndex(null)}
              onDrop={(e) => {
                e.preventDefault();
                const from = Number(e.dataTransfer.getData(dayDragMime));
                setDropDayIndex(null);
                setDragDayIndex(null);
                if (!Number.isNaN(from)) reorderDays(from, dayIndex);
              }}
            >
              <div className="relative z-[1] flex w-9 shrink-0 flex-col items-center gap-1">
                <DragHandle
                  label={`Reorder day ${dayIndex + 1}`}
                  onDragStart={(e) => {
                    e.dataTransfer.setData(dayDragMime, String(dayIndex));
                    e.dataTransfer.effectAllowed = "move";
                    setDragDayIndex(dayIndex);
                  }}
                  onDragEnd={() => {
                    setDragDayIndex(null);
                    setDropDayIndex(null);
                  }}
                />
                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-full border-2 bg-white text-xs font-bold shadow-sm ${
                    dragDayIndex === dayIndex
                      ? "border-sky-500 text-sky-800"
                      : "border-forest text-forest"
                  }`}
                >
                  D{dayIndex + 1}
                </span>
              </div>

              <article
                id={`itinerary-day-${dayIndex}`}
                className={`min-w-0 flex-1 overflow-x-hidden rounded-2xl border bg-white shadow-sm scroll-mt-24 ${
                  dropDayIndex === dayIndex
                    ? "border-forest ring-2 ring-forest/20"
                    : "border-slate-200"
                }`}
              >
                <header className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 bg-slate-50/80 px-4 py-3">
                  <div className="min-w-0 flex-1 space-y-2">
                    <label className="block text-xs font-medium text-slate-600">
                      Day title
                      <input
                        value={day.title}
                        onChange={(e) => updateDay(dayIndex, { title: e.target.value })}
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-display text-base font-semibold text-ocean placeholder:text-slate-400"
                        placeholder="e.g. Day 01 — Welcome to Bali"
                      />
                    </label>
                    <AdminRichTextField
                      compact
                      modalTitle={`Day ${dayIndex + 1} summary`}
                      label={
                        <span className="text-xs font-medium text-slate-600">Day summary</span>
                      }
                      value={day.summary ?? ""}
                      onChange={(summary) => updateDay(dayIndex, { summary })}
                      placeholder="Short summary for this day"
                      minHeight={64}
                    />
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => moveDay(dayIndex, -1)}
                      disabled={dayIndex === 0}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-white disabled:opacity-30"
                      aria-label="Move day up"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      onClick={() => moveDay(dayIndex, 1)}
                      disabled={dayIndex === days.length - 1}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-white disabled:opacity-30"
                      aria-label="Move day down"
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      onClick={() => duplicateDay(dayIndex)}
                      className="rounded-lg px-2 py-1.5 text-xs font-medium text-sky-800 hover:bg-white"
                    >
                      Duplicate
                    </button>
                    <button
                      type="button"
                      onClick={() => removeDay(dayIndex)}
                      className="rounded-lg p-1.5 text-red-600 hover:bg-white"
                      aria-label="Remove day"
                    >
                      ✕
                    </button>
                  </div>
                </header>

                <div className="space-y-4 p-4">
                  {segments.length > 0 ? (
                    <label className="block text-xs text-slate-500">
                      Location block
                      <select
                        value={day.segmentId ?? ""}
                        onChange={(e) =>
                          updateDay(dayIndex, { segmentId: e.target.value || undefined })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                      >
                        <option value="">—</option>
                        {segments.map((seg) => (
                          <option key={seg.id} value={seg.id}>
                            {seg.locationName || "Untitled"} ({seg.nights} nights)
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : null}

                  {dayImage || mediaSegment ? (
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                      {dayImage ? (
                        <div
                          className="h-24 w-full shrink-0 rounded-xl bg-cover bg-center sm:h-20 sm:w-32"
                          style={{ backgroundImage: `url(${dayImage})` }}
                        />
                      ) : null}
                      {mediaSegment ? (
                        <div className="min-w-0 flex-1 space-y-2">
                          <AdminImageUpload
                            label="Day photo"
                            segment={`${mediaSegment}/day-${dayIndex + 1}`}
                            value={day.image ?? ""}
                            onChange={(key) => updateDay(dayIndex, { image: key })}
                            onClear={() => updateDay(dayIndex, { image: "" })}
                            compact
                          />
                          <AdminImageUpload
                            label="Add day gallery photo"
                            segment={`${mediaSegment}/day-${dayIndex + 1}-gallery`}
                            value=""
                            onChange={(key) =>
                              updateDay(dayIndex, {
                                gallery: [...(day.gallery ?? []), key],
                              })
                            }
                            compact
                          />
                          {(day.gallery ?? []).length > 0 ? (
                            <ul className="space-y-1 text-xs text-slate-600">
                              {(day.gallery ?? []).map((url, gi) => (
                                <li key={gi} className="flex items-center justify-between gap-2">
                                  <span className="truncate">{url}</span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateDay(dayIndex, {
                                        gallery: (day.gallery ?? []).filter((_, j) => j !== gi),
                                      })
                                    }
                                    className="text-red-600 hover:underline"
                                  >
                                    Remove
                                  </button>
                                </li>
                              ))}
                            </ul>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  ) : null}

                  {hotels.length > 0 ? (
                    <div className="rounded-xl border border-emerald-100 bg-emerald-50/40 p-3">
                      <p className="text-xs font-semibold uppercase tracking-wide text-emerald-900">
                        Accommodation
                      </p>
                      <ul className="mt-2 space-y-2">
                        {hotels.map(({ activity, actIndex }) => (
                          <li
                            key={actIndex}
                            className="flex items-center gap-3 rounded-lg border border-white bg-white p-2"
                          >
                            {mediaSrc(activity.image) ? (
                              <div
                                className="h-12 w-12 rounded-lg bg-cover bg-center"
                                style={{ backgroundImage: `url(${mediaSrc(activity.image)})` }}
                              />
                            ) : (
                              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-slate-100 text-lg">
                                🏨
                              </div>
                            )}
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-semibold text-ocean">
                                {activity.title || "Hotel stay"}
                              </p>
                              {activity.roomTypeName || activity.stayTier ? (
                                <p className="text-xs text-slate-500">
                                  {activity.roomTypeName ?? activity.stayTier}
                                  {activity.mealPlan ? ` · ${activity.mealPlan}` : ""}
                                </p>
                              ) : null}
                            </div>
                            <button
                              type="button"
                              onClick={() => openActivityEditor(dayIndex, actIndex)}
                              className="shrink-0 text-[11px] font-semibold text-sky-800 hover:underline"
                            >
                              Edit
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  <ActivityBlock
                    title="Included activities & meals"
                    hint="Part of the default package for this day."
                    blockId="included"
                    activities={includedNonHotels(day)}
                    dayIndex={dayIndex}
                    onUpdate={(actIndex, patch) => updateActivity(dayIndex, actIndex, patch)}
                    onRemove={(actIndex) => removeActivity(dayIndex, actIndex)}
                    onDuplicate={(actIndex) => duplicateActivity(dayIndex, actIndex)}
                    onReorder={(from, to) => {
                      const indices = includedNonHotels(day).map((x) => x.actIndex);
                      reorderActivitiesInBlock(dayIndex, indices, from, to);
                    }}
                    library={library}
                    libraryFilter={libraryItemForIncludedPicker}
                    addCustomLabel="+ Add activity"
                    pickLabel="From library"
                    onAddCustom={() => addActivity(dayIndex, emptyActivity("included"))}
                    onAddFromLibrary={(item) => addActivity(dayIndex, activityFromLibrary(item))}
                    mediaSegment={mediaSegment}
                    onAddLeisureSlot={() =>
                      addActivity(dayIndex, {
                        time: "Morning",
                        timeSlot: "morning",
                        title: "",
                        leisure: true,
                        inclusion: "included",
                      })
                    }
                    propertyProfiles={propertyProfiles}
                    expandedActivityKey={expandedActivityKey}
                    onExpandedActivityKeyChange={setExpandedActivityKey}
                    libraryDestinationSlug={libraryDestinationSlug}
                  />

                  {hotels.length > 0 ? (
                    <ActivityBlock
                      title="Hotel / stay (included)"
                      hint="Stays shown in the accommodation strip above."
                      blockId="hotel"
                      activities={hotels}
                      dayIndex={dayIndex}
                      onUpdate={(actIndex, patch) => updateActivity(dayIndex, actIndex, patch)}
                      onRemove={(actIndex) => removeActivity(dayIndex, actIndex)}
                      onDuplicate={(actIndex) => duplicateActivity(dayIndex, actIndex)}
                      onReorder={(from, to) => {
                        const indices = hotels.map((x) => x.actIndex);
                        reorderActivitiesInBlock(dayIndex, indices, from, to);
                      }}
                      library={library}
                      libraryFilter={libraryItemForHotelPicker}
                      addCustomLabel="+ Custom stay"
                      pickLabel="Stay from library"
                      onAddCustom={() =>
                        addActivity(dayIndex, {
                          ...emptyActivity("included"),
                          itemType: "hotel",
                        })
                      }
                      onAddFromLibrary={(item) => addActivity(dayIndex, activityFromLibrary(item))}
                      mediaSegment={mediaSegment}
                      accentClass="border-emerald-100 bg-emerald-50/30"
                      propertyProfiles={propertyProfiles}
                      expandedActivityKey={expandedActivityKey}
                      onExpandedActivityKeyChange={setExpandedActivityKey}
                      libraryDestinationSlug={libraryDestinationSlug}
                    />
                  ) : (
                    <div className="rounded-xl border border-dashed border-emerald-200 bg-emerald-50/20 p-3">
                      <p className="text-xs text-slate-600">No hotel on this day yet.</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            addActivity(dayIndex, {
                              ...emptyActivity("included"),
                              itemType: "hotel",
                            })
                          }
                          className="text-xs font-medium text-emerald-900 hover:underline"
                        >
                          + Custom stay
                        </button>
                        <LibraryItemPicker
                          items={library.filter(libraryItemForHotelPicker)}
                          label="Stay from library"
                          destinationSlug={libraryDestinationSlug}
                          onPick={(item) => addActivity(dayIndex, activityFromLibrary(item))}
                        />
                      </div>
                    </div>
                  )}

                  <ActivityBlock
                    title="Optional add-ons"
                    hint="Travelers can opt in during booking."
                    blockId="optional"
                    activities={activitiesFor(day, "optional")}
                    dayIndex={dayIndex}
                    onUpdate={(actIndex, patch) => updateActivity(dayIndex, actIndex, patch)}
                    onRemove={(actIndex) => removeActivity(dayIndex, actIndex)}
                    onDuplicate={(actIndex) => duplicateActivity(dayIndex, actIndex)}
                    onReorder={(from, to) => {
                      const indices = activitiesFor(day, "optional").map((x) => x.actIndex);
                      reorderActivitiesInBlock(dayIndex, indices, from, to);
                    }}
                    library={library}
                    libraryFilter={libraryItemForOptionalPicker}
                    addCustomLabel="+ Custom add-on"
                    pickLabel="Add-on from library"
                    onAddCustom={() => addActivity(dayIndex, emptyActivity("optional"))}
                    onAddFromLibrary={(item) =>
                      addActivity(dayIndex, { ...activityFromLibrary(item), inclusion: "optional" })
                    }
                    mediaSegment={mediaSegment}
                    showPrice
                    accentClass="border-amber-100 bg-amber-50/30"
                    propertyProfiles={propertyProfiles}
                    expandedActivityKey={expandedActivityKey}
                    onExpandedActivityKeyChange={setExpandedActivityKey}
                    libraryDestinationSlug={libraryDestinationSlug}
                  />
                </div>
              </article>
            </div>
          );
        })}
      </div>

      <button
        type="button"
        onClick={addDay}
        className="mt-8 flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 py-4 text-sm font-semibold text-slate-600 hover:border-forest hover:bg-forest/5 hover:text-forest"
      >
        + Add another day
      </button>
      <p className="mt-3 text-center text-xs text-slate-400">
        Manage reusable items under Itinerary library in the admin sidebar.
      </p>

      <AdminConfirmDialog
        open={pendingConfirm !== null}
        title={pendingConfirm?.title ?? "Confirm"}
        message={pendingConfirm?.message ?? ""}
        confirmLabel="Remove"
        onCancel={() => setPendingConfirm(null)}
        onConfirm={() => pendingConfirm?.onConfirm()}
      />
    </div>
  );
}
