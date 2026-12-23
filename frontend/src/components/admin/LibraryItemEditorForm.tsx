"use client";

import ActivityLibraryFields from "@/components/admin/ActivityLibraryFields";
import AdminRichTextEditor from "@/components/admin/AdminRichTextEditor";
import AdminImageUpload from "@/components/admin/AdminImageUpload";
import AdminTimeField from "@/components/admin/AdminTimeField";
import type { DestinationProfile, ItineraryLibraryItem, ItineraryLibraryItemType } from "@/lib/adminApi";
import type { ItineraryInclusion, ItineraryMealType } from "@/lib/api";
import {
  INCLUSION_LABELS,
  LIBRARY_TYPE_LABELS,
  MEAL_TYPE_LABELS,
  supportsInclusion,
  supportsMealType,
} from "@/lib/itineraryMeta";

const TYPES = Object.entries(LIBRARY_TYPE_LABELS).map(([value, label]) => ({
  value: value as ItineraryLibraryItemType,
  label,
}));

const MEAL_TYPES = Object.entries(MEAL_TYPE_LABELS).map(([value, label]) => ({
  value: value as ItineraryMealType,
  label,
}));

type Props = {
  item: ItineraryLibraryItem;
  destinations: DestinationProfile[];
  uploadKey: string;
  onChange: (patch: Partial<ItineraryLibraryItem>) => void;
};

export default function LibraryItemEditorForm({
  item,
  destinations,
  uploadKey,
  onChange,
}: Props) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="block text-sm sm:col-span-2">
        Destination
        <select
          required
          value={item.destinationSlug ?? item.activityDetails?.destinationSlug ?? ""}
          onChange={(e) => onChange({ destinationSlug: e.target.value })}
          className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
        >
          <option value="">Select destination…</option>
          {destinations.map((dest) => (
            <option key={dest.slug} value={dest.slug}>
              {dest.name}
            </option>
          ))}
        </select>
      </label>
      <label className="block text-sm">
        Type
        <select
          value={item.type}
          onChange={(e) => onChange({ type: e.target.value as ItineraryLibraryItemType })}
          className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
        >
          {TYPES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>
      </label>
      <div className="sm:col-span-2">
        <AdminTimeField
          time={item.defaultTime ?? "Morning"}
          timeSlot={item.defaultTimeSlot}
          onChange={({ time, timeSlot }) =>
            onChange({
              defaultTime: time,
              defaultTimeSlot: timeSlot,
            })
          }
        />
      </div>
      {item.type === "hotel" ? (
        <>
          <label className="block text-sm sm:col-span-2">
            Stay tier label
            <input
              value={item.stayTier ?? ""}
              onChange={(e) => onChange({ stayTier: e.target.value })}
              placeholder="e.g. 5-Star Luxury"
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
            />
          </label>
          <label className="block text-sm">
            Upgrade title
            <input
              value={item.upgradeTitle ?? ""}
              onChange={(e) => onChange({ upgradeTitle: e.target.value })}
              placeholder="Upgrade to Sky Villa"
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
            />
          </label>
          <label className="block text-sm">
            Upgrade price (INR)
            <input
              type="number"
              min={0}
              value={item.upgradePrice ?? ""}
              onChange={(e) =>
                onChange({
                  upgradePrice: e.target.value ? Number(e.target.value) : undefined,
                })
              }
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
            />
          </label>
          <div className="sm:col-span-2">
            <AdminImageUpload
              label="Add gallery photo"
              segment={`library/${uploadKey}-gallery`}
              value=""
              onChange={(key) => onChange({ gallery: [...(item.gallery ?? []), key] })}
              compact
            />
            {(item.gallery ?? []).length > 0 ? (
              <ul className="mt-2 space-y-1 text-xs text-slate-600">
                {(item.gallery ?? []).map((url, gi) => (
                  <li key={gi} className="flex justify-between gap-2">
                    <span className="truncate">{url}</span>
                    <button
                      type="button"
                      onClick={() =>
                        onChange({
                          gallery: (item.gallery ?? []).filter((_, j) => j !== gi),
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
          <div className="sm:col-span-2">
            <AdminRichTextEditor
              label="Hotel description"
              value={item.description ?? ""}
              onChange={(description) => onChange({ description })}
              placeholder="Resort overview for travelers (also used on destination stay cards)."
            />
          </div>
          {item.syncedFromProperty ? (
            <p className="text-xs text-slate-500 sm:col-span-2">
              Room categories and room descriptions are managed under Admin → Stays for this property.
            </p>
          ) : (
            <div className="space-y-3 sm:col-span-2">
              <p className="text-xs font-medium text-slate-600">Room categories</p>
              {(item.roomTypes ?? []).map((room, roomIndex) => (
                <div
                  key={roomIndex}
                  className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/80 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-700">
                      Room #{roomIndex + 1}
                    </span>
                    {(item.roomTypes ?? []).length > 1 ? (
                      <button
                        type="button"
                        className="text-xs text-red-600"
                        onClick={() =>
                          onChange({
                            roomTypes: (item.roomTypes ?? []).filter((_, i) => i !== roomIndex),
                          })
                        }
                      >
                        Remove
                      </button>
                    ) : null}
                  </div>
                  <input
                    value={room.name}
                    onChange={(e) => {
                      const roomTypes = [...(item.roomTypes ?? [])];
                      roomTypes[roomIndex] = { ...room, name: e.target.value };
                      onChange({ roomTypes });
                    }}
                    placeholder="Room type name"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  />
                  <textarea
                    rows={2}
                    value={room.description ?? ""}
                    onChange={(e) => {
                      const roomTypes = [...(item.roomTypes ?? [])];
                      roomTypes[roomIndex] = { ...room, description: e.target.value };
                      onChange({ roomTypes });
                    }}
                    placeholder="Room description (size, bed, view…)"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  onChange({
                    roomTypes: [
                      ...(item.roomTypes ?? []),
                      { name: "", description: "", mealPlans: [] },
                    ],
                  })
                }
                className="text-xs font-semibold text-sky-800 hover:underline"
              >
                + Add room category
              </button>
            </div>
          )}
        </>
      ) : null}
      {supportsInclusion(item.type) ? (
        <label className="block text-sm sm:col-span-2">
          In package or add-on
          <select
            value={item.inclusion ?? "included"}
            onChange={(e) =>
              onChange({
                inclusion: e.target.value as ItineraryInclusion,
                ...(e.target.value !== "optional" ? { price: undefined } : {}),
              })
            }
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
          >
            {Object.entries(INCLUSION_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      {supportsInclusion(item.type) && item.inclusion === "optional" ? (
        <label className="block text-sm sm:col-span-2">
          Add-on price (INR)
          <input
            type="number"
            min={0}
            step={1}
            value={item.price ?? ""}
            onChange={(e) =>
              onChange({
                price: e.target.value ? Number(e.target.value) : undefined,
              })
            }
            className="mt-1 w-full max-w-xs rounded-lg border border-slate-200 px-3 py-2"
          />
        </label>
      ) : null}
      {supportsMealType(item.type) ? (
        <label className="block text-sm sm:col-span-2">
          Meal type
          <select
            value={item.mealType ?? ""}
            onChange={(e) =>
              onChange({
                mealType: (e.target.value || undefined) as ItineraryMealType | undefined,
              })
            }
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
          >
            <option value="">Select meal type…</option>
            {MEAL_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <label className="block text-sm sm:col-span-2">
        Name *
        <input
          required
          value={item.name}
          onChange={(e) => onChange({ name: e.target.value })}
          className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
        />
      </label>
      {item.type !== "activity" && item.type !== "hotel" ? (
        <>
          <label className="block text-sm sm:col-span-2">
            Location (optional)
            <input
              value={item.location ?? ""}
              onChange={(e) => onChange({ location: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
            />
          </label>
          <div className="sm:col-span-2">
            <AdminImageUpload
              label="Photo"
              segment={`library/${uploadKey}`}
              value={item.imageUrl ?? ""}
              onChange={(key) => onChange({ imageUrl: key })}
              onClear={() => onChange({ imageUrl: "" })}
              compact
            />
          </div>
          <div className="sm:col-span-2">
            <AdminRichTextEditor
              label="Notes (optional)"
              value={item.description ?? ""}
              onChange={(description) => onChange({ description })}
              minHeight={100}
            />
          </div>
        </>
      ) : (
        <ActivityLibraryFields
          activityName={item.name}
          description={item.description}
          imageUrl={item.imageUrl}
          gallery={item.gallery}
          details={item.activityDetails}
          itemKey={uploadKey}
          onDescriptionChange={(description) => onChange({ description })}
          onImageUrlChange={(imageUrl) => onChange({ imageUrl })}
          onGalleryChange={(gallery) => onChange({ gallery })}
          onDetailsChange={(activityDetails) => onChange({ activityDetails })}
        />
      )}
      <label className="mt-4 block text-sm sm:col-span-2">
        Virtual tour URL (360°)
        <input
          type="url"
          value={item.virtualTourUrl ?? ""}
          onChange={(e) =>
            onChange({
              virtualTourUrl: e.target.value.trim() || undefined,
            })
          }
          className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
          placeholder="https://geckodigital.co/vt/…"
        />
      </label>
    </div>
  );
}
