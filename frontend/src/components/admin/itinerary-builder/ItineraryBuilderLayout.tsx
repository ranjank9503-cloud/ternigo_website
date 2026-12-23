"use client";

import Link from "next/link";
import type { AutosaveStatus } from "@/lib/useItineraryAutosave";

type Props = {
  backHref: string;
  backLabel: string;
  title: string;
  subtitle?: string;
  error?: string;
  message?: string;
  saving?: boolean;
  saveLabel?: string;
  formId?: string;
  isDirty?: boolean;
  lastSavedAt?: Date | null;
  status?: "draft" | "live";
  autosaveStatus?: AutosaveStatus;
  leftPanel: React.ReactNode;
  rightPanel: React.ReactNode;
  children: React.ReactNode;
};

export default function ItineraryBuilderLayout({
  backHref,
  backLabel,
  title,
  subtitle,
  error,
  message,
  saving,
  saveLabel = "Save",
  formId = "itinerary-builder-form",
  isDirty,
  lastSavedAt,
  status = "draft",
  autosaveStatus = "idle",
  leftPanel,
  rightPanel,
  children,
}: Props) {
  const autosaveLabel =
    autosaveStatus === "pending"
      ? "Autosave in a moment…"
      : autosaveStatus === "saving"
        ? "Autosaving…"
        : autosaveStatus === "saved"
          ? "Saved automatically"
          : autosaveStatus === "error"
            ? "Autosave failed — save manually"
            : null;
  return (
    <div className="mx-auto flex min-h-0 w-full max-w-[1600px] flex-1 flex-col overflow-hidden">
      <Link
        href={backHref}
        className="shrink-0 text-sm font-medium text-sky-800 hover:underline"
      >
        ← {backLabel}
      </Link>

      <div className="mt-4 flex shrink-0 flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="font-display text-2xl font-semibold text-ocean md:text-3xl">{title}</h2>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide ${
                status === "live"
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {status === "live" ? "Live" : "Draft"}
            </span>
            {isDirty ? (
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
                Unsaved changes
              </span>
            ) : null}
          </div>
          {subtitle ? <p className="mt-1 text-sm text-slate-500">{subtitle}</p> : null}
          {lastSavedAt ? (
            <p className="mt-1 text-xs text-slate-400">
              Last saved {lastSavedAt.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
            </p>
          ) : null}
          {autosaveLabel ? (
            <p
              className={`mt-1 text-xs ${
                autosaveStatus === "error" ? "text-red-600" : "text-slate-400"
              }`}
            >
              {autosaveLabel}
            </p>
          ) : null}
        </div>
        <button
          type="submit"
          form={formId}
          disabled={saving}
          className="rounded-xl bg-forest px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-forest-light disabled:opacity-60"
        >
          {saving ? "Saving…" : saveLabel}
        </button>
      </div>

      {error ? (
        <p className="mt-4 shrink-0 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      ) : null}
      {message ? (
        <p className="mt-4 shrink-0 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {message}
        </p>
      ) : null}

      <div className="mt-6 grid min-h-0 flex-1 gap-6 overscroll-y-contain max-xl:overflow-y-auto xl:min-h-0 xl:grid-cols-[minmax(240px,280px)_minmax(0,1fr)_minmax(260px,300px)] xl:grid-rows-[minmax(0,1fr)] xl:overflow-hidden">
        <aside className="min-h-0 space-y-4 xl:overflow-y-auto xl:overscroll-y-contain xl:pr-1">
          {leftPanel}
        </aside>
        <section className="min-h-0 min-w-0 xl:overflow-y-auto xl:overscroll-y-contain xl:pr-1 xl:pb-2">
          {children}
        </section>
        <aside className="min-h-0 space-y-4 xl:overflow-y-auto xl:overscroll-y-contain xl:pl-1">
          {rightPanel}
        </aside>
      </div>
    </div>
  );
}
