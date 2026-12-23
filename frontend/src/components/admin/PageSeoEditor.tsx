"use client";

import AdminRichTextField from "@/components/admin/AdminRichTextField";
import type { AdminPageSeoEntry } from "@/lib/adminApi";
import { plainTextFromHtml } from "@/lib/richText";
import { useState } from "react";

type Props = {
  pages: AdminPageSeoEntry[];
  onSave: (overrides: Record<string, Partial<AdminPageSeoEntry>>) => Promise<void>;
};

function metaDescriptionPlainText(value: string) {
  return plainTextFromHtml(value).replace(/\s+/g, " ").trim();
}

export default function PageSeoEditor({ pages, onSave }: Props) {
  const [rows, setRows] = useState<AdminPageSeoEntry[]>(pages);
  const [expandedKey, setExpandedKey] = useState<string | null>(pages[0]?.key ?? null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  function patchRow(key: string, patch: Partial<AdminPageSeoEntry>) {
    setRows((prev) => prev.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  }

  async function handleSave() {
    setError("");
    setMessage("");
    const overrides: Record<string, Partial<AdminPageSeoEntry>> = {};
    for (const row of rows) {
      overrides[row.key] = {
        title: row.title.trim(),
        description: row.description.trim(),
        ogTitle: row.ogTitle.trim(),
        ogDescription: row.ogDescription.trim(),
        noIndex: row.noIndex,
      };
    }
    setSaving(true);
    try {
      await onSave(overrides);
      setMessage("Saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mt-8 space-y-3">
      {rows.map((row) => {
        const open = expandedKey === row.key;
        return (
          <PageSeoSection
            key={row.key}
            row={row}
            open={open}
            onToggle={() => setExpandedKey(open ? null : row.key)}
            onPatch={(patch) => patchRow(row.key, patch)}
          />
        );
      })}

      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      {message ? <p className="text-sm text-emerald-700">{message}</p> : null}

      <button
        type="button"
        disabled={saving}
        onClick={() => void handleSave()}
        className="rounded-xl bg-ocean px-5 py-2.5 text-sm font-semibold text-white hover:bg-ocean/90 disabled:opacity-60"
      >
        {saving ? "Saving…" : "Save SEO metadata"}
      </button>
    </div>
  );
}

function PageSeoSection({
  row,
  open,
  onToggle,
  onPatch,
}: {
  row: AdminPageSeoEntry;
  open: boolean;
  onToggle: () => void;
  onPatch: (patch: Partial<AdminPageSeoEntry>) => void;
}) {
  const liveDescPlain = metaDescriptionPlainText(row.effectiveDescription || row.defaultDescription);

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full items-start justify-between gap-4 px-5 py-4 text-left hover:bg-slate-50"
      >
        <div>
          <p className="text-sm font-semibold text-ocean">{row.label}</p>
          <p className="mt-0.5 font-mono text-xs text-slate-400">{row.path}</p>
          <p className="mt-2 text-xs text-slate-500">
            <span className="font-medium text-slate-600">Meta title:</span>{" "}
            {row.effectiveTitle || row.defaultTitle}
          </p>
          <p className="mt-0.5 line-clamp-2 text-xs text-slate-500">
            <span className="font-medium text-slate-600">Meta description:</span> {liveDescPlain}
          </p>
        </div>
        <span className="shrink-0 text-sm text-slate-400">{open ? "▲" : "▼"}</span>
      </button>

      {open ? (
        <div className="space-y-6 border-t border-slate-100 px-5 pb-5 pt-4">
          <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">
            Leave fields blank to use defaults. Search engines use plain text from your description
            (formatting is stripped automatically).
          </p>

          <section className="space-y-4 rounded-xl border border-sky-100 bg-sky-50/40 p-4">
            <div>
              <h3 className="text-sm font-semibold text-ocean">Meta title &amp; description</h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Shown in Google results and browser tabs for this page.
              </p>
            </div>

            <MetaTitleField
              label="Meta title"
              hint={`Default: ${row.defaultTitle}`}
              value={row.title}
              defaultPreview={row.defaultTitle}
              onChange={(title) => onPatch({ title })}
            />

            <div>
              <AdminRichTextField
                compact
                expandable
                modalTitle={`Meta description — ${row.label}`}
                label="Meta description"
                placeholder={row.defaultDescription}
                value={row.description}
                onChange={(description) => onPatch({ description })}
                minHeight={100}
              />
              <p className="mt-1 text-xs text-slate-500">
                Default: {row.defaultDescription.slice(0, 120)}
                {row.defaultDescription.length > 120 ? "…" : ""}
              </p>
              <CharacterCount
                current={metaDescriptionPlainText(row.description || row.defaultDescription)}
                max={320}
                label="Plain-text length (search snippet)"
              />
            </div>
          </section>

          <details className="rounded-xl border border-slate-100 bg-slate-50/50 px-4 py-3">
            <summary className="cursor-pointer text-sm font-semibold text-slate-700">
              Open Graph (social link previews)
            </summary>
            <div className="mt-4 space-y-4">
              <MetaTitleField
                label="OG title"
                hint="Falls back to meta title when empty."
                value={row.ogTitle}
                onChange={(ogTitle) => onPatch({ ogTitle })}
              />
              <p className="text-xs text-slate-500">Falls back to meta description when empty.</p>
              <AdminRichTextField
                compact
                expandable
                modalTitle={`OG description — ${row.label}`}
                label="OG description"
                value={row.ogDescription}
                onChange={(ogDescription) => onPatch({ ogDescription })}
                minHeight={80}
              />
            </div>
          </details>

          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={row.noIndex}
              onChange={(e) => onPatch({ noIndex: e.target.checked })}
              className="rounded border-slate-300"
            />
            Hide from search engines (noindex)
          </label>
        </div>
      ) : null}
    </div>
  );
}

function MetaTitleField({
  label,
  hint,
  value,
  defaultPreview,
  onChange,
}: {
  label: string;
  hint: string;
  value: string;
  defaultPreview?: string;
  onChange: (value: string) => void;
}) {
  const effective = value.trim() || defaultPreview || "";
  return (
    <label className="block text-xs font-medium text-slate-600">
      {label}
      <span className="mt-0.5 block font-normal text-slate-400">{hint}</span>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={defaultPreview}
        className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
      />
      <CharacterCount current={effective} max={120} label="Title length" />
    </label>
  );
}

function CharacterCount({
  current,
  max,
  label,
}: {
  current: string;
  max: number;
  label: string;
}) {
  const len = current.length;
  const over = len > max;
  return (
    <p className={`mt-1 text-xs ${over ? "font-medium text-amber-700" : "text-slate-400"}`}>
      {label}: {len}/{max}
    </p>
  );
}