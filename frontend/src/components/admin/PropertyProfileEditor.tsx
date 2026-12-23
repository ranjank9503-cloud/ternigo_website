"use client";

import type { ReactNode } from "react";
import AdminImageUpload from "@/components/admin/AdminImageUpload";
import AdminRichTextEditor from "@/components/admin/AdminRichTextEditor";
import StringListEditor from "@/components/admin/destination-editor/StringListEditor";
import type { DestinationProfile, PropertyProfile } from "@/lib/adminApi";
import {
  MEAL_PLAN_OPTIONS,
  MONTH_OPTIONS,
  PROPERTY_STAR_CATEGORIES,
  emptyPropertyRoomType,
} from "@/lib/propertyProfileDefaults";

const inputClass = "mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm";

type Props = {
  property: PropertyProfile;
  destinations: DestinationProfile[];
  onChange: (property: PropertyProfile) => void;
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="group rounded-2xl border border-slate-200 bg-slate-50/50 open:bg-white">
      <summary className="cursor-pointer list-none px-4 py-3 text-sm font-semibold text-ocean marker:content-none [&::-webkit-details-marker]:hidden">
        <span className="flex items-center justify-between">
          {title}
          <span className="text-xs font-normal text-slate-400 group-open:hidden">Expand</span>
        </span>
      </summary>
      <div className="space-y-4 border-t border-slate-100 px-4 py-4">{children}</div>
    </details>
  );
}

export default function PropertyProfileEditor({ property, destinations, onChange }: Props) {
  const uploadSegment = `properties/${property.slug.trim() || "draft"}`;

  function patch(partial: Partial<PropertyProfile>) {
    onChange({ ...property, ...partial });
  }

  const linkedDestination = destinations.find((d) => d.slug === property.destinationSlug);

  return (
    <div className="space-y-3">
      <Section title="Basics & publishing">
        <div className="flex flex-wrap justify-end gap-4 text-xs text-slate-600">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={property.live !== false}
              onChange={(e) => patch({ live: e.target.checked })}
            />
            Live on website
          </label>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600">
          <span className="font-medium text-slate-700">Guest rating</span>
          {typeof property.reviews === "number" ? (
            <p className="mt-1">
              {property.reviews.toFixed(1)} / 10 — synced automatically (not editable here). Public
              listings require {">="} 8.5 when a score is present.
            </p>
          ) : (
            <p className="mt-1 text-slate-400">Not synced yet — review score is managed via API.</p>
          )}
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <label className="block text-xs font-medium text-slate-600">
            Destination *
            <select
              required
              value={property.destinationSlug}
              onChange={(e) => patch({ destinationSlug: e.target.value })}
              className={inputClass}
            >
              <option value="">Select destination…</option>
              {destinations.map((dest) => (
                <option key={dest.slug} value={dest.slug}>
                  {dest.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs font-medium text-slate-600">
            Star / category
            <select
              value={property.category}
              onChange={(e) => patch({ category: e.target.value })}
              className={inputClass}
            >
              <option value="">—</option>
              {PROPERTY_STAR_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs font-medium text-slate-600 md:col-span-2">
            Resort / hotel name *
            <input
              required
              value={property.name}
              onChange={(e) => patch({ name: e.target.value })}
              className={inputClass}
            />
          </label>
          <label className="block text-xs font-medium text-slate-600 md:col-span-2">
            URL slug
            <input
              value={property.slug}
              onChange={(e) => patch({ slug: e.target.value })}
              className={`${inputClass} font-mono`}
            />
          </label>
        </div>
        <div className="md:col-span-2">
          <AdminRichTextEditor
            label={<span className="text-xs font-medium text-slate-600">Hotel description</span>}
            value={property.description}
            onChange={(description) => patch({ description })}
            placeholder="Overview of the resort, location, and experience…"
            minHeight={160}
          />
        </div>
        <StringListEditor
          label="Sub-category tags"
          hint="e.g. Beachfront, Eco-Resort, City Center"
          values={property.subCategory}
          onChange={(subCategory) => patch({ subCategory })}
        />
        <StringListEditor
          label="Vibe / target audience"
          values={property.vibes}
          onChange={(vibes) => patch({ vibes })}
        />
      </Section>

      <Section title="Media">
        <AdminImageUpload
          label="Thumbnail (listing grid)"
          segment={uploadSegment}
          value={property.thumbnailImage}
          onChange={(key) => patch({ thumbnailImage: key })}
          onClear={() => patch({ thumbnailImage: "" })}
        />
        <div>
          <p className="text-xs font-medium text-slate-600">Property gallery</p>
          <div className="mt-2 space-y-3">
            {property.heroImages.map((url, index) => (
              <AdminImageUpload
                key={index}
                compact
                segment={uploadSegment}
                value={url}
                onChange={(key) => {
                  const heroImages = [...property.heroImages];
                  heroImages[index] = key;
                  patch({ heroImages });
                }}
                onClear={() =>
                  patch({ heroImages: property.heroImages.filter((_, i) => i !== index) })
                }
              />
            ))}
            <button
              type="button"
              onClick={() => patch({ heroImages: [...property.heroImages, ""] })}
              className="text-xs font-semibold text-sky-800 hover:underline"
            >
              + Add gallery image
            </button>
          </div>
        </div>
        <label className="block text-xs font-medium text-slate-600">
          Promotional video URL
          <input
            value={property.propertyVideo ?? ""}
            onChange={(e) => patch({ propertyVideo: e.target.value })}
            className={inputClass}
            placeholder="YouTube, Vimeo, or direct MP4"
          />
        </label>
        <label className="block text-xs font-medium text-slate-600">
          Virtual tour URL (360°)
          <input
            type="url"
            value={property.virtualTourUrl ?? ""}
            onChange={(e) => patch({ virtualTourUrl: e.target.value })}
            className={inputClass}
            placeholder="https://geckodigital.co/vt/YourHotel/"
          />
          <span className="mt-1 block text-[11px] font-normal text-slate-400">
            Shown to travelers in a full-screen embed (Gecko Digital, Matterport, etc.).
          </span>
        </label>
        <StringListEditor
          label="Traveller stories (short video links)"
          values={property.travellerStories}
          onChange={(travellerStories) => patch({ travellerStories })}
          placeholder="https://…"
        />
      </Section>

      <Section title="Room types">
        <p className="text-xs text-slate-500">
          Add one row per room category. Tentative price is per night per couple (INR).
        </p>
        {property.roomTypes.map((room, roomIndex) => (
          <div
            key={roomIndex}
            className="space-y-3 rounded-xl border border-slate-200 bg-white p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold text-ocean">Room #{roomIndex + 1}</p>
              {property.roomTypes.length > 1 ? (
                <button
                  type="button"
                  className="text-xs text-red-600"
                  onClick={() =>
                    patch({
                      roomTypes: property.roomTypes.filter((_, i) => i !== roomIndex),
                    })
                  }
                >
                  Remove room
                </button>
              ) : null}
            </div>
            <label className="block text-xs font-medium text-slate-600">
              Room type name *
              <input
                value={room.name}
                onChange={(e) => {
                  const roomTypes = [...property.roomTypes];
                  roomTypes[roomIndex] = { ...room, name: e.target.value };
                  patch({ roomTypes });
                }}
                className={inputClass}
                placeholder="Ocean View Villa"
              />
            </label>
            <label className="block text-xs font-medium text-slate-600">
              Room description
              <textarea
                value={room.description ?? ""}
                onChange={(e) => {
                  const roomTypes = [...property.roomTypes];
                  roomTypes[roomIndex] = { ...room, description: e.target.value };
                  patch({ roomTypes });
                }}
                rows={3}
                className={inputClass}
                placeholder="Size, bed type, view, bathroom — shown on the stay page and in itineraries."
              />
            </label>
            <label className="block text-xs font-medium text-slate-600">
              Tentative price (INR / night / couple)
              <input
                type="number"
                min={0}
                value={room.tentativePrice ?? ""}
                onChange={(e) => {
                  const roomTypes = [...property.roomTypes];
                  const raw = e.target.value;
                  roomTypes[roomIndex] = {
                    ...room,
                    tentativePrice: raw === "" ? undefined : Number(raw),
                  };
                  patch({ roomTypes });
                }}
                className={inputClass}
              />
            </label>
            <div>
              <p className="text-xs font-medium text-slate-600">Meal plans</p>
              <p className="mt-0.5 text-[11px] text-slate-400">
                Select every plan this room offers — the itinerary builder only allows those plans for
                this stay.
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {MEAL_PLAN_OPTIONS.map((plan) => {
                  const checked = room.mealPlans.includes(plan);
                  return (
                    <button
                      key={plan}
                      type="button"
                      onClick={() => {
                        const roomTypes = [...property.roomTypes];
                        const mealPlans = checked
                          ? room.mealPlans.filter((p) => p !== plan)
                          : [...room.mealPlans, plan];
                        roomTypes[roomIndex] = { ...room, mealPlans };
                        patch({ roomTypes });
                      }}
                      className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                        checked
                          ? "border-forest bg-forest/10 text-forest"
                          : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                      }`}
                    >
                      {plan}
                    </button>
                  );
                })}
              </div>
            </div>
            <StringListEditor
              label="Room amenities"
              values={room.amenities}
              onChange={(amenities) => {
                const roomTypes = [...property.roomTypes];
                roomTypes[roomIndex] = { ...room, amenities };
                patch({ roomTypes });
              }}
            />
            <label className="block text-xs font-medium text-slate-600">
              Room walkthrough video URL
              <input
                value={room.video ?? ""}
                onChange={(e) => {
                  const roomTypes = [...property.roomTypes];
                  roomTypes[roomIndex] = { ...room, video: e.target.value };
                  patch({ roomTypes });
                }}
                className={inputClass}
              />
            </label>
            <div>
              <p className="text-xs font-medium text-slate-600">Room images</p>
              <div className="mt-2 space-y-2">
                {room.images.map((url, imageIndex) => (
                  <AdminImageUpload
                    key={imageIndex}
                    compact
                    segment={`${uploadSegment}/rooms/${roomIndex}`}
                    value={url}
                    onChange={(key) => {
                      const roomTypes = [...property.roomTypes];
                      const images = [...room.images];
                      images[imageIndex] = key;
                      roomTypes[roomIndex] = { ...room, images };
                      patch({ roomTypes });
                    }}
                    onClear={() => {
                      const roomTypes = [...property.roomTypes];
                      roomTypes[roomIndex] = {
                        ...room,
                        images: room.images.filter((_, i) => i !== imageIndex),
                      };
                      patch({ roomTypes });
                    }}
                  />
                ))}
                <button
                  type="button"
                  onClick={() => {
                    const roomTypes = [...property.roomTypes];
                    roomTypes[roomIndex] = { ...room, images: [...room.images, ""] };
                    patch({ roomTypes });
                  }}
                  className="text-xs font-semibold text-sky-800 hover:underline"
                >
                  + Add room image
                </button>
              </div>
            </div>
          </div>
        ))}
        <button
          type="button"
          onClick={() => patch({ roomTypes: [...property.roomTypes, emptyPropertyRoomType()] })}
          className="text-sm font-semibold text-sky-800 hover:underline"
        >
          + Add room type
        </button>
      </Section>

      <Section title="Offers, inclusions, exclusions & add-ons">
        <label className="block text-xs font-medium text-slate-600">
          Special offers
          <input
            value={property.specialOffers ?? ""}
            onChange={(e) => patch({ specialOffers: e.target.value })}
            className={inputClass}
            placeholder="Stay 4 Nights, Pay 3"
          />
        </label>
        <StringListEditor
          label="Inclusions"
          values={property.inclusions}
          onChange={(inclusions) => patch({ inclusions })}
        />
        <StringListEditor
          label="Exclusions"
          values={property.exclusions ?? []}
          onChange={(exclusions) => patch({ exclusions })}
        />
        <div>
          <p className="text-xs font-medium text-slate-600">Optional add-ons (INR)</p>
          <div className="mt-2 space-y-2">
            {property.addOns.map((addon, index) => (
              <div key={index} className="flex flex-wrap gap-2">
                <input
                  value={addon.item}
                  placeholder="Floating breakfast"
                  onChange={(e) => {
                    const addOns = [...property.addOns];
                    addOns[index] = { ...addon, item: e.target.value };
                    patch({ addOns });
                  }}
                  className="min-w-[12rem] flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
                <input
                  type="number"
                  min={0}
                  value={addon.price}
                  onChange={(e) => {
                    const addOns = [...property.addOns];
                    addOns[index] = { ...addon, price: Number(e.target.value) };
                    patch({ addOns });
                  }}
                  className="w-28 rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
                <button
                  type="button"
                  className="text-xs text-red-600"
                  onClick={() => patch({ addOns: property.addOns.filter((_, i) => i !== index) })}
                >
                  Remove
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() => patch({ addOns: [...property.addOns, { item: "", price: 0 }] })}
              className="text-xs font-semibold text-sky-800 hover:underline"
            >
              + Add add-on
            </button>
          </div>
        </div>
      </Section>

      <Section title="Location & transfers">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-xs font-medium text-slate-600">
            City name
            <input
              value={property.cityName ?? ""}
              onChange={(e) => patch({ cityName: e.target.value })}
              className={inputClass}
              placeholder="e.g. Malé, Kandy"
            />
          </label>
          <label className="block text-xs font-medium text-slate-600">
            Place <span className="font-normal text-slate-400">(optional)</span>
            <input
              value={property.place ?? ""}
              onChange={(e) => patch({ place: e.target.value })}
              className={inputClass}
              placeholder="e.g. North Malé Atoll, Seminyak Beach"
            />
          </label>
          <label className="block text-xs font-medium text-slate-600">
            Latitude
            <input
              type="number"
              step="any"
              value={property.mapLocation?.lat ?? ""}
              onChange={(e) => {
                if (e.target.value === "") {
                  patch({ mapLocation: undefined });
                  return;
                }
                const lat = Number(e.target.value);
                const lng = property.mapLocation?.lng ?? 0;
                patch({ mapLocation: { lat, lng } });
              }}
              className={inputClass}
            />
          </label>
          <label className="block text-xs font-medium text-slate-600">
            Longitude
            <input
              type="number"
              step="any"
              value={property.mapLocation?.lng ?? ""}
              onChange={(e) => {
                if (e.target.value === "") {
                  patch({ mapLocation: undefined });
                  return;
                }
                const lng = Number(e.target.value);
                const lat = property.mapLocation?.lat ?? 0;
                patch({ mapLocation: { lat, lng } });
              }}
              className={inputClass}
            />
          </label>
        </div>
        <label className="block text-xs font-medium text-slate-600">
          Nearest airport (code)
          <input
            list="property-airports"
            value={property.nearestAirport ?? ""}
            onChange={(e) => patch({ nearestAirport: e.target.value })}
            className={inputClass}
            placeholder="MLE - Male International"
          />
          <datalist id="property-airports">
            {(linkedDestination?.airports ?? []).map((ap) => (
              <option key={ap.code} value={`${ap.code} - ${ap.name}`} />
            ))}
          </datalist>
        </label>
        <div>
          <p className="text-xs font-medium text-slate-600">Transfer details</p>
          <div className="mt-2 space-y-2">
            {property.transferDetails.map((transfer, index) => (
              <div key={index} className="flex flex-wrap gap-2">
                <input
                  value={transfer.type}
                  placeholder="Seaplane"
                  onChange={(e) => {
                    const transferDetails = [...property.transferDetails];
                    transferDetails[index] = { ...transfer, type: e.target.value };
                    patch({ transferDetails });
                  }}
                  className="min-w-[8rem] flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
                <input
                  value={transfer.duration}
                  placeholder="45 mins"
                  onChange={(e) => {
                    const transferDetails = [...property.transferDetails];
                    transferDetails[index] = { ...transfer, duration: e.target.value };
                    patch({ transferDetails });
                  }}
                  className="w-32 rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
                <button
                  type="button"
                  className="text-xs text-red-600"
                  onClick={() =>
                    patch({
                      transferDetails: property.transferDetails.filter((_, i) => i !== index),
                    })
                  }
                >
                  Remove
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                patch({ transferDetails: [...property.transferDetails, { type: "", duration: "" }] })
              }
              className="text-xs font-semibold text-sky-800 hover:underline"
            >
              + Add transfer
            </button>
          </div>
        </div>
      </Section>

      <Section title="Facilities, activities & nearby">
        <StringListEditor
          label="Property facilities"
          values={property.facilities}
          onChange={(facilities) => patch({ facilities })}
        />
        <div>
          <p className="text-xs font-medium text-slate-600">On-site activities</p>
          <div className="mt-2 space-y-2">
            {property.activities.map((activity, index) => (
              <div key={index} className="flex flex-wrap gap-2">
                <input
                  value={activity.name}
                  placeholder="Snorkeling"
                  onChange={(e) => {
                    const activities = [...property.activities];
                    activities[index] = { ...activity, name: e.target.value };
                    patch({ activities });
                  }}
                  className="min-w-[10rem] flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
                <input
                  value={activity.type}
                  placeholder="Complimentary"
                  onChange={(e) => {
                    const activities = [...property.activities];
                    activities[index] = { ...activity, type: e.target.value };
                    patch({ activities });
                  }}
                  className="w-36 rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
                <button
                  type="button"
                  className="text-xs text-red-600"
                  onClick={() =>
                    patch({ activities: property.activities.filter((_, i) => i !== index) })
                  }
                >
                  Remove
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                patch({ activities: [...property.activities, { name: "", type: "" }] })
              }
              className="text-xs font-semibold text-sky-800 hover:underline"
            >
              + Add activity
            </button>
          </div>
        </div>
        <div>
          <p className="text-xs font-medium text-slate-600">Attractions nearby</p>
          <div className="mt-2 space-y-2">
            {property.attractionsNearby.map((spot, index) => (
              <div key={index} className="flex flex-wrap gap-2">
                <input
                  value={spot.name}
                  onChange={(e) => {
                    const attractionsNearby = [...property.attractionsNearby];
                    attractionsNearby[index] = { ...spot, name: e.target.value };
                    patch({ attractionsNearby });
                  }}
                  className="min-w-[10rem] flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
                <input
                  value={spot.distance}
                  placeholder="2.5 km"
                  onChange={(e) => {
                    const attractionsNearby = [...property.attractionsNearby];
                    attractionsNearby[index] = { ...spot, distance: e.target.value };
                    patch({ attractionsNearby });
                  }}
                  className="w-28 rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
                <button
                  type="button"
                  className="text-xs text-red-600"
                  onClick={() =>
                    patch({
                      attractionsNearby: property.attractionsNearby.filter((_, i) => i !== index),
                    })
                  }
                >
                  Remove
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                patch({
                  attractionsNearby: [...property.attractionsNearby, { name: "", distance: "" }],
                })
              }
              className="text-xs font-semibold text-sky-800 hover:underline"
            >
              + Add attraction
            </button>
          </div>
        </div>
        <div>
          <p className="text-xs font-medium text-slate-600">Best months to visit (this property)</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {MONTH_OPTIONS.map((month) => {
              const checked = property.bestTimeToVisit.includes(month);
              return (
                <label key={month} className="flex items-center gap-1 text-xs text-slate-600">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => {
                      const bestTimeToVisit = checked
                        ? property.bestTimeToVisit.filter((m) => m !== month)
                        : [...property.bestTimeToVisit, month];
                      patch({ bestTimeToVisit });
                    }}
                  />
                  {month.slice(0, 3)}
                </label>
              );
            })}
          </div>
        </div>
      </Section>

      <Section title="Property policies & rules">
        <div className="grid gap-3 sm:grid-cols-2">
          {(
            [
              ["checkIn", "Check-in"],
              ["checkOut", "Check-out"],
              ["cancellation", "Cancellation"],
              ["children", "Children"],
              ["pets", "Pets"],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="block text-xs font-medium text-slate-600">
              {label}
              <input
                value={property.propertyPolicy[key] ?? ""}
                onChange={(e) =>
                  patch({
                    propertyPolicy: { ...property.propertyPolicy, [key]: e.target.value },
                  })
                }
                className={inputClass}
              />
            </label>
          ))}
        </div>
        <label className="block text-xs font-medium text-slate-600">
          Other property notes
          <textarea
            value={property.propertyPolicy.notes ?? ""}
            onChange={(e) =>
              patch({
                propertyPolicy: { ...property.propertyPolicy, notes: e.target.value },
              })
            }
            rows={3}
            className={inputClass}
          />
        </label>
        <StringListEditor
          label="House rules"
          values={property.houseRules}
          onChange={(houseRules) => patch({ houseRules })}
        />
      </Section>

      <Section title="Destination policy (read-only)">
        {linkedDestination ? (
          <div className="space-y-3 text-sm text-slate-600">
            <p>
              Pulled from <strong>{linkedDestination.name}</strong> for travellers on the public
              property page.
            </p>
            {linkedDestination.visaPolicy.length ? (
              <div>
                <p className="text-xs font-semibold uppercase text-slate-400">Visa</p>
                <ul className="mt-1 list-disc pl-5">
                  {linkedDestination.visaPolicy.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            {linkedDestination.passportPolicy.length ? (
              <div>
                <p className="text-xs font-semibold uppercase text-slate-400">Passport</p>
                <ul className="mt-1 list-disc pl-5">
                  {linkedDestination.passportPolicy.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            {(linkedDestination.placeRules.dos.length ||
              linkedDestination.placeRules.donts.length) ? (
              <div>
                <p className="text-xs font-semibold uppercase text-slate-400">Traveller conduct</p>
                <div className="mt-1 grid gap-3 sm:grid-cols-2">
                  <ul className="list-disc pl-5">
                    {linkedDestination.placeRules.dos.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                  <ul className="list-disc pl-5">
                    {linkedDestination.placeRules.donts.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : null}
          </div>
        ) : (
          <p className="text-sm text-slate-500">Select a destination to preview linked policies.</p>
        )}
      </Section>
    </div>
  );
}
