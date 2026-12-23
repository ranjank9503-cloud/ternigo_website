"use client";

import AdminImageUpload from "@/components/admin/AdminImageUpload";
import AdminRichTextField from "@/components/admin/AdminRichTextField";
import type { CatalogPlace } from "@/lib/adminApi";
import { mediaSrc } from "@/lib/media";
import { formatInr } from "@/lib/pricing";
import {
  PACKAGE_PRICE_BASIS_OPTIONS,
  patchPlaceDuration,
  packagePriceBasisLabel,
} from "@/lib/packageCatalogMeta";
import Link from "next/link";

type Props = {
  title: string;
  slug: string;
  place?: CatalogPlace | null;
  packageEditHref?: string;
  /** Package edit page: editable fields */
  editable?: {
    place: CatalogPlace;
    onChange: (place: CatalogPlace) => void;
    uploadSegment: string;
    featured?: boolean;
    onFeaturedChange?: (featured: boolean) => void;
    live?: boolean;
    onLiveChange?: (live: boolean) => void;
    destinationOptions?: { slug: string; name: string }[];
    themeOptions?: string[];
  };
};

function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <label className="block text-xs font-medium text-slate-600">
      {label}
      {hint ? <span className="mt-0.5 block font-normal text-slate-400">{hint}</span> : null}
      <div className="mt-1.5">{children}</div>
    </label>
  );
}

export default function ItineraryBuilderTripPanel({
  title,
  slug,
  place,
  packageEditHref,
  editable,
}: Props) {
  const displayPlace = editable?.place ?? place;
  const hero = mediaSrc(displayPlace?.image);
  const inputClass = "w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-ocean";

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Trip</p>
        {editable ? (
          <div className="mt-3 space-y-3">
            <div className="flex flex-wrap items-center justify-end gap-4 text-xs text-slate-600">
              {editable.onLiveChange ? (
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={editable.live !== false}
                    onChange={(e) => editable.onLiveChange?.(e.target.checked)}
                  />
                  Live on website
                </label>
              ) : null}
              {editable.onFeaturedChange ? (
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={editable.featured ?? false}
                    disabled={editable.live === false}
                    onChange={(e) => editable.onFeaturedChange?.(e.target.checked)}
                  />
                  Show on home
                </label>
              ) : null}
            </div>
            <Field label="Inquiry name *">
              <input
                required
                value={editable.place.inquiryName}
                onChange={(e) =>
                  editable.onChange({ ...editable.place, inquiryName: e.target.value })
                }
                className={inputClass}
              />
            </Field>
            <Field label="Slug">
              <input
                value={editable.place.slug}
                onChange={(e) => editable.onChange({ ...editable.place, slug: e.target.value })}
                placeholder="auto from name if empty"
                className={inputClass}
              />
            </Field>
            <Field label="Display title">
              <input
                value={editable.place.title ?? ""}
                onChange={(e) => editable.onChange({ ...editable.place, title: e.target.value })}
                className={inputClass}
              />
            </Field>
            {editable.destinationOptions?.length ? (
              <Field label="Linked destination" hint="Package appears on this destination page">
                <select
                  value={editable.place.destinationSlug ?? editable.place.slug}
                  onChange={(e) =>
                    editable.onChange({
                      ...editable.place,
                      destinationSlug: e.target.value,
                    })
                  }
                  className={inputClass}
                >
                  {editable.destinationOptions.map((opt) => (
                    <option key={opt.slug} value={opt.slug}>
                      {opt.name}
                    </option>
                  ))}
                </select>
              </Field>
            ) : null}
            <Field label="Destination / region">
              <input
                value={editable.place.region ?? ""}
                onChange={(e) => editable.onChange({ ...editable.place, region: e.target.value })}
                className={inputClass}
              />
            </Field>
            <Field label="Package pricing" hint="How the website calculates the starting price">
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ["manual", "Fixed package rate"],
                    ["itinerary", "Sum from itinerary line items"],
                  ] as const
                ).map(([value, label]) => {
                  const selected = (editable.place.packagePriceSource ?? "manual") === value;
                  return (
                    <label
                      key={value}
                      className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-xs ${
                        selected
                          ? "border-forest bg-forest/10 text-ocean"
                          : "border-slate-200 bg-white text-slate-600"
                      }`}
                    >
                      <input
                        type="radio"
                        name="packagePriceSource"
                        className="sr-only"
                        checked={selected}
                        onChange={() =>
                          editable.onChange({
                            ...editable.place,
                            packagePriceSource: value,
                          })
                        }
                      />
                      {label}
                    </label>
                  );
                })}
              </div>
            </Field>
            <Field label="Duration" hint="Shown on packages and inquiry forms (e.g. 3 nights · 4 days)">
              <div className="grid grid-cols-2 gap-2">
                <label className="block text-[11px] text-slate-500">
                  Nights
                  <input
                    type="number"
                    min={0}
                    value={editable.place.durationNights ?? ""}
                    onChange={(e) => {
                      const nights = e.target.value === "" ? 0 : Number(e.target.value);
                      editable.onChange(
                        patchPlaceDuration(editable.place, {
                          durationNights: nights,
                          durationDays:
                            editable.place.durationDays ??
                            Math.max(1, Math.round(nights) + 1),
                        }),
                      );
                    }}
                    className={`${inputClass} mt-1`}
                  />
                </label>
                <label className="block text-[11px] text-slate-500">
                  Days
                  <input
                    type="number"
                    min={1}
                    value={editable.place.durationDays ?? ""}
                    onChange={(e) => {
                      const days = e.target.value === "" ? 1 : Number(e.target.value);
                      editable.onChange(
                        patchPlaceDuration(editable.place, {
                          durationDays: days,
                          durationNights:
                            editable.place.durationNights ??
                            Math.max(0, Math.round(days) - 1),
                        }),
                      );
                    }}
                    className={`${inputClass} mt-1`}
                  />
                </label>
              </div>
              {editable.place.duration ? (
                <p className="mt-2 text-xs font-medium text-slate-600">{editable.place.duration}</p>
              ) : null}
            </Field>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Field
                label="Base price (INR)"
                hint={
                  editable.place.packagePriceSource === "itinerary"
                    ? "Fallback if no priced line items"
                    : undefined
                }
              >
                <input
                  type="number"
                  min={0}
                  value={editable.place.packagePrice ?? ""}
                  onChange={(e) =>
                    editable.onChange({
                      ...editable.place,
                      packagePrice: e.target.value ? Number(e.target.value) : undefined,
                    })
                  }
                  className={inputClass}
                  disabled={editable.place.packagePriceSource === "itinerary"}
                />
              </Field>
              <Field label="Price applies to">
                <select
                  value={editable.place.packagePriceBasis ?? "couple"}
                  onChange={(e) =>
                    editable.onChange({
                      ...editable.place,
                      packagePriceBasis: e.target.value as CatalogPlace["packagePriceBasis"],
                    })
                  }
                  className={inputClass}
                >
                  {PACKAGE_PRICE_BASIS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            {editable.themeOptions?.length ? (
              <Field
                label="Travel styles (themes)"
                hint="Shown on the website when visitors browse by travel style"
              >
                <div className="flex flex-wrap gap-2">
                  {editable.themeOptions.map((theme) => {
                    const selected = (editable.place.themes ?? []).includes(theme);
                    return (
                      <label
                        key={theme}
                        className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-xs ${
                          selected
                            ? "border-coral bg-coral/10 text-ocean"
                            : "border-slate-200 bg-white text-slate-600"
                        }`}
                      >
                        <input
                          type="checkbox"
                          className="sr-only"
                          checked={selected}
                          onChange={() => {
                            const current = editable.place.themes ?? [];
                            const next = selected
                              ? current.filter((t) => t !== theme)
                              : [...current, theme];
                            editable.onChange({
                              ...editable.place,
                              themes: next.length ? next : undefined,
                            });
                          }}
                        />
                        {theme}
                      </label>
                    );
                  })}
                </div>
              </Field>
            ) : null}
            <Field
              label="Highlights"
              hint="Short selling line on package cards — use lists for bullet highlights"
            >
              <AdminRichTextField
                compact
                modalTitle="Package highlights"
                value={editable.place.highlights ?? ""}
                onChange={(highlights) =>
                  editable.onChange({ ...editable.place, highlights })
                }
                placeholder="Beach sunsets · private pool villas · curated local experiences…"
                minHeight={72}
              />
            </Field>
            <Field label="Description" hint="Longer overview on the booking page">
              <AdminRichTextField
                compact
                modalTitle="Package description"
                value={editable.place.description ?? ""}
                onChange={(description) =>
                  editable.onChange({ ...editable.place, description })
                }
                placeholder="Who this trip is for, pace, and what makes it special…"
                minHeight={72}
              />
            </Field>
          </div>
        ) : (
          <div className="mt-3">
            <p className="font-display text-lg font-semibold text-ocean">{title}</p>
            <p className="mt-1 font-mono text-xs text-slate-500">{slug}</p>
            {displayPlace?.region ? (
              <p className="mt-2 text-sm text-slate-600">{displayPlace.region}</p>
            ) : null}
            {displayPlace?.duration ? (
              <p className="text-sm text-slate-600">{displayPlace.duration}</p>
            ) : null}
            {displayPlace?.packagePrice ? (
              <p className="mt-1 text-sm font-semibold text-forest">
                {formatInr(displayPlace.packagePrice)}
                {displayPlace.packagePriceBasis
                  ? ` · ${packagePriceBasisLabel(displayPlace.packagePriceBasis)}`
                  : ""}
              </p>
            ) : null}
            {packageEditHref ? (
              <Link
                href={packageEditHref}
                className="mt-3 inline-block text-xs font-medium text-sky-800 hover:underline"
              >
                Edit package details →
              </Link>
            ) : null}
          </div>
        )}
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <p className="border-b border-slate-100 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
          Hero image
        </p>
        <div className="p-4">
          {hero ? (
            <div
              className="mb-3 h-32 w-full rounded-xl bg-cover bg-center"
              style={{ backgroundImage: `url(${hero})` }}
            />
          ) : (
            <div className="mb-3 flex h-32 items-center justify-center rounded-xl bg-slate-100 text-xs text-slate-400">
              No cover yet
            </div>
          )}
          {editable ? (
            <div className="space-y-2">
              <AdminImageUpload
                label="Cover image"
                segment={editable.uploadSegment}
                value={editable.place.image ?? ""}
                onChange={(key) => editable.onChange({ ...editable.place, image: key })}
                onClear={() => editable.onChange({ ...editable.place, image: "" })}
                compact
              />
              <input
                value={editable.place.image ?? ""}
                onChange={(e) => editable.onChange({ ...editable.place, image: e.target.value })}
                placeholder="Or image URL"
                className={inputClass}
              />
              <p className="text-[11px] leading-snug text-slate-500">
                Extra package photos (not day-by-day). Travelers see them on{" "}
                <span className="font-medium text-slate-600">View &amp; Book</span> as “Package photos.”
                Cover image is used on package cards.
              </p>
              <AdminImageUpload
                label="Add gallery photo"
                segment={`${editable.uploadSegment}/gallery`}
                value=""
                onChange={(key) =>
                  editable.onChange({
                    ...editable.place,
                    gallery: [...(editable.place.gallery ?? []), key],
                  })
                }
                compact
              />
              {(editable.place.gallery ?? []).length > 0 ? (
                <div className="space-y-2">
                  <div className="grid grid-cols-3 gap-2">
                    {(editable.place.gallery ?? []).map((key, i) => {
                      const src = mediaSrc(key);
                      return (
                        <div
                          key={`gallery-${i}-${key}`}
                          className="relative aspect-[4/3] overflow-hidden rounded-lg border border-slate-200 bg-slate-100"
                        >
                          {src ? (
                            <div
                              className="absolute inset-0 bg-cover bg-center"
                              style={{ backgroundImage: `url(${src})` }}
                            />
                          ) : (
                            <span className="flex h-full items-center justify-center text-[10px] text-slate-400">
                              Preview
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  <ul className="space-y-1 text-xs text-slate-600">
                    {(editable.place.gallery ?? []).map((key, i) => (
                      <li key={`${key}-${i}`} className="flex justify-between gap-2">
                        <span className="truncate">{key}</span>
                        <button
                          type="button"
                          onClick={() =>
                            editable.onChange({
                              ...editable.place,
                              gallery: (editable.place.gallery ?? []).filter((_, idx) => idx !== i),
                            })
                          }
                          className="text-red-600 hover:underline"
                        >
                          Remove
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          ) : displayPlace?.image ? null : (
            <p className="text-xs text-slate-500">Upload a cover on the package editor.</p>
          )}
        </div>
      </div>
    </div>
  );
}
