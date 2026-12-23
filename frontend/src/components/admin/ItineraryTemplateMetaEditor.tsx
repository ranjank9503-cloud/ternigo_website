"use client";

import AdminRichTextField from "@/components/admin/AdminRichTextField";
import type { ItineraryTemplate } from "@/lib/adminApi";
import type { RouteTransportMode } from "@/lib/api";
import { TRANSPORT_LABELS } from "@/lib/itineraryMeta";
import { emptyRouteStop, emptySegment } from "@/lib/itineraryTemplate";

type Props = {
  template: ItineraryTemplate;
  onChange: (template: ItineraryTemplate) => void;
  variant?: "default" | "sidebar";
};

const TRANSPORTS = Object.entries(TRANSPORT_LABELS) as [RouteTransportMode, string][];

function Panel({
  title,
  description,
  defaultOpen = true,
  children,
}: {
  title: string;
  description?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  return (
    <details
      open={defaultOpen}
      className="group rounded-2xl border border-slate-200 bg-white shadow-sm [&_summary::-webkit-details-marker]:hidden"
    >
      <summary className="flex cursor-pointer list-none items-start justify-between gap-2 px-4 py-3">
        <div>
          <p className="text-sm font-semibold text-ocean">{title}</p>
          {description ? <p className="mt-0.5 text-xs text-slate-500">{description}</p> : null}
        </div>
        <span className="text-slate-400 transition group-open:rotate-180">▾</span>
      </summary>
      <div className="border-t border-slate-100 px-4 pb-4 pt-3">{children}</div>
    </details>
  );
}

export default function ItineraryTemplateMetaEditor({
  template,
  onChange,
  variant = "default",
}: Props) {
  const segments = template.segments ?? [];
  const route = template.route ?? [];

  function patch(partial: Partial<ItineraryTemplate>) {
    onChange({ ...template, ...partial });
  }

  const wrapperClass =
    variant === "sidebar" ? "space-y-3" : "mt-4 space-y-4 rounded-xl border border-slate-200 bg-slate-50/50 p-4";

  return (
    <div className={wrapperClass}>
      <Panel
        title="Location blocks"
        description="Group days by location and night counts."
        defaultOpen={variant === "sidebar"}
      >
        <div className="space-y-2">
          {segments.map((segment, index) => (
            <div
              key={segment.id}
              className="flex flex-wrap items-end gap-2 rounded-xl border border-slate-100 bg-slate-50/80 p-3"
            >
              <label className="min-w-[8rem] flex-1 text-xs text-slate-600">
                Location name
                <input
                  value={segment.locationName}
                  onChange={(e) => {
                    const next = [...segments];
                    next[index] = { ...segment, locationName: e.target.value };
                    patch({ segments: next });
                  }}
                  placeholder="Phuket"
                  className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-sm"
                />
              </label>
              <label className="w-20 text-xs text-slate-600">
                Nights
                <input
                  type="number"
                  min={1}
                  value={segment.nights}
                  onChange={(e) => {
                    const next = [...segments];
                    next[index] = { ...segment, nights: Number(e.target.value) || 1 };
                    patch({ segments: next });
                  }}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-sm"
                />
              </label>
              <button
                type="button"
                onClick={() => {
                  const name = segment.locationName.trim() || "this location block";
                  if (!window.confirm(`Remove location block “${name}”?`)) return;
                  patch({ segments: segments.filter((_, i) => i !== index) });
                }}
                className="pb-1.5 text-xs text-red-600 hover:underline"
              >
                Remove
              </button>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => patch({ segments: [...segments, emptySegment()] })}
          className="mt-2 text-xs font-medium text-sky-800 hover:underline"
        >
          + Add location block
        </button>
      </Panel>

      <Panel
        title="Route timeline"
        description="Stops in the booking sidebar; set transport between stops."
        defaultOpen={route.length > 0}
      >
        <div className="space-y-2">
          {route.map((stop, index) => (
            <div
              key={stop.id ?? `route-${index}`}
              className="grid gap-2 rounded-xl border border-slate-100 bg-slate-50/80 p-3 sm:grid-cols-2"
            >
              <label className="text-xs text-slate-600 sm:col-span-2">
                Stop label
                <input
                  value={stop.label}
                  onChange={(e) => {
                    const next = [...route];
                    next[index] = { ...stop, label: e.target.value };
                    patch({ route: next });
                  }}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-sm"
                />
              </label>
              {index < route.length - 1 ? (
                <>
                  <label className="text-xs text-slate-600">
                    Transport to next
                    <select
                      value={stop.transportToNext ?? ""}
                      onChange={(e) => {
                        const next = [...route];
                        next[index] = {
                          ...stop,
                          transportToNext: (e.target.value || undefined) as RouteTransportMode,
                        };
                        patch({ route: next });
                      }}
                      className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-sm"
                    >
                      <option value="">—</option>
                      {TRANSPORTS.map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="text-xs text-slate-600">
                    Transfer description
                    <input
                      value={stop.transportLabel ?? ""}
                      onChange={(e) => {
                        const next = [...route];
                        next[index] = { ...stop, transportLabel: e.target.value };
                        patch({ route: next });
                      }}
                      placeholder="Ferry to Phi Phi Island"
                      className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-sm"
                    />
                  </label>
                </>
              ) : null}
              <button
                type="button"
                onClick={() => {
                  const name = stop.label.trim() || `stop ${index + 1}`;
                  if (!window.confirm(`Remove route stop “${name}”?`)) return;
                  patch({ route: route.filter((_, i) => i !== index) });
                }}
                className="text-left text-xs text-red-600 hover:underline sm:col-span-2"
              >
                Remove stop
              </button>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => patch({ route: [...route, emptyRouteStop()] })}
          className="mt-2 text-xs font-medium text-sky-800 hover:underline"
        >
          + Add route stop
        </button>
      </Panel>

      <Panel title="Trip includes" description="Shown at the bottom of the traveler itinerary." defaultOpen={Boolean(template.tripIncludes?.trim())}>
        <AdminRichTextField
          compact
          modalTitle="Trip includes"
          label="Inclusions"
          value={template.tripIncludes ?? ""}
          onChange={(tripIncludes) => patch({ tripIncludes })}
          placeholder="Transfers, visa assistance, daily breakfast…"
        />
      </Panel>
      <Panel
        title="Trip exclusions"
        description="What is not covered — shown below inclusions on the traveler itinerary."
        defaultOpen={Boolean(template.tripExcludes?.trim())}
      >
        <AdminRichTextField
          compact
          modalTitle="Trip exclusions"
          label="Exclusions"
          value={template.tripExcludes ?? ""}
          onChange={(tripExcludes) => patch({ tripExcludes })}
          placeholder="International flights, personal expenses, visa fees…"
        />
      </Panel>
      <Panel
        title="Additional notes"
        description="Extra information for travelers — shown after inclusions and exclusions."
        defaultOpen={Boolean(template.tripNotes?.trim())}
      >
        <AdminRichTextField
          compact
          modalTitle="Additional notes"
          label="Notes"
          value={template.tripNotes ?? ""}
          onChange={(tripNotes) => patch({ tripNotes })}
          placeholder="Payment terms, check-in times, dress codes, seasonal tips…"
        />
      </Panel>
    </div>
  );
}
