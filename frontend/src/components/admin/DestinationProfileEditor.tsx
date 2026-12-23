"use client";

import type { ReactNode } from "react";
import AdminImageUpload from "@/components/admin/AdminImageUpload";
import AdminRichTextEditor from "@/components/admin/AdminRichTextEditor";
import StringListEditor from "@/components/admin/destination-editor/StringListEditor";
import type { DestinationProfile } from "@/lib/adminApi";
import { MONTH_OPTIONS } from "@/lib/destinationProfileDefaults";

const inputClass = "mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm";

type Props = {
  profile: DestinationProfile;
  onChange: (profile: DestinationProfile) => void;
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

export default function DestinationProfileEditor({ profile, onChange }: Props) {
  const uploadSegment = `destinations/${profile.slug.trim() || "draft"}`;

  function patch(partial: Partial<DestinationProfile>) {
    onChange({ ...profile, ...partial });
  }

  return (
    <div className="space-y-3">
      <Section title="Basics & publishing">
        <div className="flex flex-wrap justify-end gap-4 text-xs text-slate-600">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={profile.live !== false}
              onChange={(e) =>
                patch({
                  live: e.target.checked,
                  ...(e.target.checked ? {} : { featured: false }),
                })
              }
            />
            Live on website
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={profile.featured}
              disabled={profile.live === false}
              onChange={(e) => patch({ featured: e.target.checked })}
            />
            Show on home
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={profile.visaFree}
              onChange={(e) => patch({ visaFree: e.target.checked })}
            />
            Visa free
          </label>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <label className="block text-xs font-medium text-slate-600">
            Name *
            <input
              required
              value={profile.name}
              onChange={(e) =>
                patch({
                  name: e.target.value,
                  inquiryName: profile.inquiryName || e.target.value,
                })
              }
              className={inputClass}
            />
          </label>
          <label className="block text-xs font-medium text-slate-600">
            Slug
            <input
              value={profile.slug}
              onChange={(e) => patch({ slug: e.target.value })}
              className={`${inputClass} font-mono`}
            />
          </label>
          <label className="block text-xs font-medium text-slate-600">
            Type
            <select
              value={profile.destinationType}
              onChange={(e) =>
                patch({
                  destinationType: e.target.value as DestinationProfile["destinationType"],
                })
              }
              className={inputClass}
            >
              <option value="International">International</option>
              <option value="Domestic">Domestic</option>
            </select>
          </label>
          <label className="block text-xs font-medium text-slate-600">
            Inquiry form name
            <input
              value={profile.inquiryName}
              onChange={(e) => patch({ inquiryName: e.target.value })}
              className={inputClass}
            />
          </label>
        </div>
        <AdminRichTextEditor
          label={<span className="text-xs font-medium text-slate-600">Description</span>}
          value={profile.description}
          onChange={(description) => patch({ description })}
          minHeight={140}
        />
        <label className="block text-xs font-medium text-slate-600">
          Vibes (comma-separated tags)
          <input
            value={(profile.vibes ?? []).join(", ")}
            onChange={(e) =>
              patch({
                vibes: e.target.value.split(",").map((s) => s.trim()),
              })
            }
            className={inputClass}
            placeholder="Beach, Nightlife, Culture"
          />
        </label>
      </Section>

      <Section title="Media">
        <AdminImageUpload
          label="Thumbnail (card image)"
          segment={uploadSegment}
          value={profile.thumbnailImage}
          onChange={(key) => patch({ thumbnailImage: key })}
          onClear={() => patch({ thumbnailImage: "" })}
        />
        <label className="block text-xs font-medium text-slate-600">
          Hero video (YouTube / Vimeo URL or MP4 link)
          <input
            value={profile.destinationVideo ?? ""}
            onChange={(e) => patch({ destinationVideo: e.target.value })}
            className={inputClass}
            placeholder="https://www.youtube.com/watch?v=..."
          />
        </label>
        <div>
          <p className="text-xs font-medium text-slate-600">Hero image carousel</p>
          <p className="mt-0.5 text-xs text-slate-400">
            Image 1 is the large banner on the destination page. Add a second image (or more) to
            show a photo gallery directly under that banner.
          </p>
          <div className="mt-2 space-y-3">
            {profile.heroImages.map((url, index) => (
              <div key={index} className="rounded-xl border border-slate-200 bg-white p-3">
                <AdminImageUpload
                  label={`Hero image ${index + 1}`}
                  segment={`${uploadSegment}/hero`}
                  value={url}
                  onChange={(key) => {
                    const heroImages = [...profile.heroImages];
                    heroImages[index] = key;
                    patch({ heroImages });
                  }}
                  onClear={() =>
                    patch({ heroImages: profile.heroImages.filter((_, i) => i !== index) })
                  }
                  compact
                />
              </div>
            ))}
            <button
              type="button"
              onClick={() => patch({ heroImages: [...profile.heroImages, ""] })}
              className="text-xs font-semibold text-sky-800 hover:underline"
            >
              + Add hero image
            </button>
          </div>
        </div>
      </Section>

      <Section title="Visa & passport">
        <StringListEditor
          label="Visa policy bullets"
          values={profile.visaPolicy}
          onChange={(visaPolicy) => patch({ visaPolicy })}
          placeholder="Visa free for Indians — 30 days"
        />
        <StringListEditor
          label="Passport requirements"
          values={profile.passportPolicy}
          onChange={(passportPolicy) => patch({ passportPolicy })}
        />
      </Section>

      <Section title="Major attractions">
        {profile.majorAttractions.map((item, index) => (
          <div key={index} className="rounded-xl border border-slate-200 bg-white p-3 space-y-2">
            <input
              value={item.name}
              placeholder="Name"
              onChange={(e) => {
                const majorAttractions = [...profile.majorAttractions];
                majorAttractions[index] = { ...item, name: e.target.value };
                patch({ majorAttractions });
              }}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <textarea
              rows={2}
              value={item.desc ?? ""}
              placeholder="Short description"
              onChange={(e) => {
                const majorAttractions = [...profile.majorAttractions];
                majorAttractions[index] = { ...item, desc: e.target.value };
                patch({ majorAttractions });
              }}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <AdminImageUpload
              label="Image"
              segment={`${uploadSegment}/attractions`}
              value={item.image ?? ""}
              onChange={(key) => {
                const majorAttractions = [...profile.majorAttractions];
                majorAttractions[index] = { ...item, image: key };
                patch({ majorAttractions });
              }}
              onClear={() => {
                const majorAttractions = [...profile.majorAttractions];
                const { image: _removed, ...rest } = item;
                majorAttractions[index] = rest;
                patch({ majorAttractions });
              }}
              compact
            />
            <button
              type="button"
              onClick={() =>
                patch({
                  majorAttractions: profile.majorAttractions.filter((_, i) => i !== index),
                })
              }
              className="text-xs text-red-600 hover:underline"
            >
              Remove attraction
            </button>
          </div>
        ))}
        <button
          type="button"
          onClick={() =>
            patch({
              majorAttractions: [...profile.majorAttractions, { name: "", desc: "" }],
            })
          }
          className="text-xs font-semibold text-sky-800 hover:underline"
        >
          + Add attraction
        </button>
      </Section>

      <Section title="Travel intel">
        <div className="grid gap-3 md:grid-cols-2">
          <label className="block text-xs font-medium text-slate-600">
            Recommended duration
            <input
              value={profile.recommendedDuration}
              onChange={(e) => patch({ recommendedDuration: e.target.value })}
              className={inputClass}
            />
          </label>
          <label className="block text-xs font-medium text-slate-600">
            IANA timezone
            <input
              value={profile.timezone ?? ""}
              onChange={(e) => patch({ timezone: e.target.value })}
              placeholder="Asia/Makassar"
              className={inputClass}
            />
          </label>
          <label className="block text-xs font-medium text-slate-600">
            Season
            <input
              value={profile.season ?? ""}
              onChange={(e) => patch({ season: e.target.value })}
              className={inputClass}
            />
          </label>
          <label className="block text-xs font-medium text-slate-600">
            Currency (ISO)
            <input
              value={profile.currency ?? ""}
              onChange={(e) => patch({ currency: e.target.value.toUpperCase() })}
              maxLength={3}
              className={inputClass}
            />
          </label>
          <label className="block text-xs font-medium text-slate-600">
            Average daily budget
            <input
              value={profile.averageDailyBudget ?? ""}
              onChange={(e) => patch({ averageDailyBudget: e.target.value })}
              className={inputClass}
            />
          </label>
          <label className="flex items-end gap-2 pb-2 text-xs text-slate-600">
            <input
              type="checkbox"
              checked={Boolean(profile.currencyConversionCalculator)}
              onChange={(e) => patch({ currencyConversionCalculator: e.target.checked })}
            />
            Show INR → local currency widget
          </label>
        </div>
        <p className="text-xs font-medium text-slate-600">Best months to visit</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {MONTH_OPTIONS.map((month) => {
            const selected = profile.bestTimeToVisit.includes(month);
            return (
              <button
                key={month}
                type="button"
                onClick={() => {
                  const next = selected
                    ? profile.bestTimeToVisit.filter((m) => m !== month)
                    : [...profile.bestTimeToVisit, month];
                  patch({ bestTimeToVisit: next });
                }}
                className={`rounded-full px-3 py-1 text-xs font-medium ${
                  selected
                    ? "bg-ocean text-white"
                    : "border border-slate-200 bg-white text-slate-600"
                }`}
              >
                {month.slice(0, 3)}
              </button>
            );
          })}
        </div>
        <StringListEditor
          label="Airports"
          hint="Code + name per row"
          values={profile.airports.map((a) => (a.code ? `${a.code} — ${a.name}` : a.name))}
          onChange={(lines) =>
            patch({
              airports: lines.map((line) => {
                if (!line.trim()) return { code: "", name: "" };
                const [codePart, ...rest] = line.split("—");
                const name = rest.join("—").trim() || line.trim();
                const code = rest.length ? codePart.trim() : "";
                return { code, name };
              }),
            })
          }
          placeholder="DPS — Ngurah Rai International"
        />
        <StringListEditor
          label="Local transport options"
          values={profile.localTransport}
          onChange={(localTransport) => patch({ localTransport })}
        />
        <label className="block text-xs font-medium text-slate-600">
          Power & plug
          <input
            value={profile.powerPlugType ?? ""}
            onChange={(e) => patch({ powerPlugType: e.target.value })}
            className={inputClass}
          />
        </label>
        <label className="block text-xs font-medium text-slate-600">
          SIM & connectivity
          <textarea
            rows={2}
            value={profile.simConnectivity ?? ""}
            onChange={(e) => patch({ simConnectivity: e.target.value })}
            className={inputClass}
          />
        </label>
        <label className="block text-xs font-medium text-slate-600">
          Spoken languages
          <input
            value={profile.spokenLanguages ?? ""}
            onChange={(e) => patch({ spokenLanguages: e.target.value })}
            className={inputClass}
          />
        </label>
        <label className="block text-xs font-medium text-slate-600">
          Dietary & food info
          <textarea
            rows={3}
            value={profile.dietaryFoodInfo ?? ""}
            onChange={(e) => patch({ dietaryFoodInfo: e.target.value })}
            className={inputClass}
          />
        </label>
        <label className="block text-xs font-medium text-slate-600">
          Safety index / vibe
          <input
            value={profile.safetyIndex ?? ""}
            onChange={(e) => patch({ safetyIndex: e.target.value })}
            className={inputClass}
          />
        </label>
      </Section>

      <Section title="Food, rules & essentials">
        {profile.mustTryDishes.map((dish, index) => (
          <div key={index} className="grid gap-2 rounded-xl border border-slate-200 bg-white p-3 md:grid-cols-2">
            <input
              value={dish.name}
              placeholder="Dish name"
              onChange={(e) => {
                const mustTryDishes = [...profile.mustTryDishes];
                mustTryDishes[index] = { ...dish, name: e.target.value };
                patch({ mustTryDishes });
              }}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              value={dish.desc ?? ""}
              placeholder="Description"
              onChange={(e) => {
                const mustTryDishes = [...profile.mustTryDishes];
                mustTryDishes[index] = { ...dish, desc: e.target.value };
                patch({ mustTryDishes });
              }}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <button
              type="button"
              onClick={() =>
                patch({ mustTryDishes: profile.mustTryDishes.filter((_, i) => i !== index) })
              }
              className="text-left text-xs text-red-600 md:col-span-2"
            >
              Remove dish
            </button>
          </div>
        ))}
        <button
          type="button"
          onClick={() => patch({ mustTryDishes: [...profile.mustTryDishes, { name: "" }] })}
          className="text-xs font-semibold text-sky-800 hover:underline"
        >
          + Add dish
        </button>
        <div className="grid gap-4 md:grid-cols-2">
          <StringListEditor
            label="Do's"
            values={profile.placeRules.dos}
            onChange={(dos) => patch({ placeRules: { ...profile.placeRules, dos } })}
          />
          <StringListEditor
            label="Don'ts"
            values={profile.placeRules.donts}
            onChange={(donts) => patch({ placeRules: { ...profile.placeRules, donts } })}
          />
        </div>
        <StringListEditor
          label="Packing essentials"
          values={profile.packingEssentials}
          onChange={(packingEssentials) => patch({ packingEssentials })}
        />
        <StringListEditor
          label="Scams to avoid"
          values={profile.scamsToAvoid}
          onChange={(scamsToAvoid) => patch({ scamsToAvoid })}
        />
        <StringListEditor
          label="Important notes (banners)"
          values={profile.importantNotes}
          onChange={(importantNotes) => patch({ importantNotes })}
        />
      </Section>

      <Section title="Emergency numbers">
        {Object.entries(profile.emergencyNumbers).map(([label, phone], index) => (
          <div key={`${label}-${index}`} className="flex gap-2">
            <input
              value={label}
              placeholder="Service"
              onChange={(e) => {
                const entries = Object.entries(profile.emergencyNumbers);
                entries[index] = [e.target.value, phone];
                patch({
                  emergencyNumbers: Object.fromEntries(entries.filter(([k]) => k.trim())),
                });
              }}
              className="w-1/3 rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              value={phone}
              placeholder="Number"
              onChange={(e) => {
                const entries = Object.entries(profile.emergencyNumbers);
                entries[index] = [label, e.target.value];
                patch({ emergencyNumbers: Object.fromEntries(entries) });
              }}
              className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <button
              type="button"
              onClick={() => {
                const { [label]: _drop, ...rest } = profile.emergencyNumbers;
                patch({ emergencyNumbers: rest });
              }}
              className="text-xs text-red-600"
            >
              ×
            </button>
          </div>
        ))}
        <button
          type="button"
          onClick={() =>
            patch({
              emergencyNumbers: {
                ...profile.emergencyNumbers,
                [`Contact ${Object.keys(profile.emergencyNumbers).length + 1}`]: "",
              },
            })
          }
          className="text-xs font-semibold text-sky-800 hover:underline"
        >
          + Add emergency contact
        </button>
      </Section>

      <Section title="Related content (public page)">
        <StringListEditor
          label="Related itinerary slugs (shown if not already in packages list)"
          values={profile.relatedItinerarySlugs ?? []}
          onChange={(relatedItinerarySlugs) => patch({ relatedItinerarySlugs })}
          placeholder="thailand"
        />
        <StringListEditor
          label="Related guide URLs (https links shown on destination page)"
          values={profile.relatedBlogIds ?? []}
          onChange={(relatedBlogIds) => patch({ relatedBlogIds })}
          placeholder="https://…"
        />
        <p className="text-xs text-slate-500">
          Internal blog UUIDs are not shown to travellers — use full https URLs for guides.
        </p>
      </Section>

      <Section title="Map pin">
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block text-xs font-medium text-slate-600">
            Latitude
            <input
              type="number"
              step="any"
              value={profile.mapPin?.lat ?? ""}
              onChange={(e) => {
                const lat = Number(e.target.value);
                patch({
                  mapPin: {
                    lat,
                    lng: profile.mapPin?.lng ?? 0,
                    zoom: profile.mapPin?.zoom ?? 10,
                  },
                });
              }}
              className={inputClass}
            />
          </label>
          <label className="block text-xs font-medium text-slate-600">
            Longitude
            <input
              type="number"
              step="any"
              value={profile.mapPin?.lng ?? ""}
              onChange={(e) => {
                const lng = Number(e.target.value);
                patch({
                  mapPin: {
                    lat: profile.mapPin?.lat ?? 0,
                    lng,
                    zoom: profile.mapPin?.zoom ?? 10,
                  },
                });
              }}
              className={inputClass}
            />
          </label>
          <label className="block text-xs font-medium text-slate-600">
            Zoom
            <input
              type="number"
              min={1}
              max={18}
              value={profile.mapPin?.zoom ?? 10}
              onChange={(e) => {
                const zoom = Number(e.target.value);
                if (!profile.mapPin) return;
                patch({ mapPin: { ...profile.mapPin, zoom } });
              }}
              className={inputClass}
            />
          </label>
        </div>
      </Section>
    </div>
  );
}
