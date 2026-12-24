"use client";

import { CrmSpinner } from "@/components/admin/crm/fm0/CrmLoading";
import CrmSelect from "@/components/admin/crm/fm0/CrmSelect";
import {
  fetchLeadImportFields,
  parseLeadImportFile,
  parseLeadImportGoogleSheet,
  runLeadImport,
  type LeadImportFieldDef,
  type LeadImportParseResult,
} from "@/lib/adminCrmApi";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

type Step = "source" | "map" | "run" | "done";

const SOURCE_DEFAULTS = [
  { value: "phone", label: "Phone call" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "website", label: "Website" },
  { value: "instagram", label: "Instagram" },
  { value: "meta_ad", label: "Meta ad" },
  { value: "referral", label: "Referral" },
  { value: "walk_in", label: "Walk-in" },
  { value: "email", label: "Email" },
  { value: "other", label: "Other" },
];

export default function CrmLeadImportWizard() {
  const [step, setStep] = useState<Step>("source");
  const [fields, setFields] = useState<LeadImportFieldDef[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const [file, setFile] = useState<File | null>(null);
  const [googleUrl, setGoogleUrl] = useState("");
  const [parsed, setParsed] = useState<LeadImportParseResult | null>(null);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [defaultSource, setDefaultSource] = useState("phone");
  const [phoneCountryCode, setPhoneCountryCode] = useState("91");
  const [duplicatePolicy, setDuplicatePolicy] = useState<"skip" | "create">("skip");
  const [runSummary, setRunSummary] = useState<{
    created: number;
    skipped: number;
    failed: number;
    total: number;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchLeadImportFields()
      .then(setFields)
      .catch(() => {});
  }, []);

  const previewRows = useMemo(() => parsed?.rows.slice(0, 5) ?? [], [parsed]);

  const mappingValid = Boolean(mapping.contactName && mapping.contactPhone);

  const applyParsed = useCallback((result: LeadImportParseResult) => {
    setParsed(result);
    setMapping(result.suggestedMapping ?? {});
    setFields(result.fields?.length ? result.fields : fields);
    setStep("map");
    setError("");
  }, [fields]);

  async function onParse() {
    setBusy(true);
    setError("");
    try {
      let result: LeadImportParseResult;
      if (file) {
        result = await parseLeadImportFile(file);
      } else if (googleUrl.trim()) {
        result = await parseLeadImportGoogleSheet(googleUrl);
      } else {
        setError("Choose a file or paste a Google Sheet link.");
        setBusy(false);
        return;
      }
      applyParsed(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Parse failed.");
    } finally {
      setBusy(false);
    }
  }

  async function onImport() {
    if (!parsed || !mappingValid) return;
    setBusy(true);
    setError("");
    setStep("run");
    try {
      const result = await runLeadImport({
        rows: parsed.rows,
        mapping,
        defaults: {
          manualSource: defaultSource,
          phoneCountryCode,
        },
        duplicatePolicy,
      });
      setRunSummary(result.summary);
      setStep("done");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Import failed.");
      setStep("map");
    } finally {
      setBusy(false);
    }
  }

  function reset() {
    setStep("source");
    setFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    setGoogleUrl("");
    setParsed(null);
    setMapping({});
    setRunSummary(null);
    setError("");
  }

  return (
    <div className="flex flex-col gap-6">
      <p className="crm-muted m-0 text-sm">
        Upload Excel (.xlsx) or CSV, or link a Google Sheet (must be viewable with link). Map columns to
        the same fields as <strong>+ New lead</strong>, then import up to 500 rows per run.
      </p>

      {error ? <p className="text-sm text-[var(--crm-danger)]">{error}</p> : null}

      {step === "source" ? (
        <section className="rounded-xl border border-[var(--crm-line)] bg-[var(--crm-raised)] p-5">
          <h2 className="m-0 text-base font-semibold text-[var(--crm-ink)]">1 · Source file</h2>
          <div className="mt-4">
            <p className="m-0 text-sm font-medium text-[var(--crm-ink)]">Spreadsheet file</p>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                className="crm-btn-quiet"
                onClick={() => fileInputRef.current?.click()}
              >
                Choose file
              </button>
              <span className="crm-muted text-sm">{file?.name ?? "No file chosen"}</span>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.xlsx,.xls,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
              className="sr-only"
              onChange={(e) => {
                setFile(e.target.files?.[0] ?? null);
                if (e.target.files?.[0]) setGoogleUrl("");
              }}
            />
          </div>
          <p className="crm-muted my-3 text-center text-xs">or</p>
          <label className="block text-sm font-medium text-[var(--crm-ink)]">
            Google Sheets URL
            <input
              type="url"
              placeholder="https://docs.google.com/spreadsheets/d/…"
              value={googleUrl}
              onChange={(e) => {
                setGoogleUrl(e.target.value);
                if (e.target.value) setFile(null);
              }}
              className="mt-2 w-full rounded-xl border-[1.5px] border-[var(--crm-line-strong)] px-3 py-2 text-sm"
            />
          </label>
          <p className="crm-muted mt-2 text-xs">
            Sheet must be shared so anyone with the link can view, or export CSV and upload instead.
          </p>
          <button
            type="button"
            className="crm-btn-primary mt-4"
            disabled={busy || (!file && !googleUrl.trim())}
            onClick={() => void onParse()}
          >
            {busy ? "Reading…" : "Next: map columns"}
          </button>
        </section>
      ) : null}

      {step === "map" && parsed ? (
        <section className="flex flex-col gap-5 rounded-xl border border-[var(--crm-line)] bg-[var(--crm-raised)] p-5">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <h2 className="m-0 text-base font-semibold text-[var(--crm-ink)]">2 · Map columns</h2>
            <p className="crm-muted m-0 text-sm">
              {parsed.rows.length} row{parsed.rows.length === 1 ? "" : "s"}
              {parsed.truncated ? ` (of ${parsed.totalRows}; max 500)` : ""} · {parsed.columns.length}{" "}
              columns
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-medium text-[var(--crm-ink)]">
              Default source (when column empty)
              <CrmSelect className="mt-1.5" value={defaultSource} onChange={(e) => setDefaultSource(e.target.value)}>
                {SOURCE_DEFAULTS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </CrmSelect>
            </label>
            <label className="text-sm font-medium text-[var(--crm-ink)]">
              Default country code (10-digit phones)
              <CrmSelect
                className="mt-1.5"
                value={phoneCountryCode}
                onChange={(e) => setPhoneCountryCode(e.target.value)}
              >
                <option value="91">+91 India</option>
                <option value="1">+1 US/CA</option>
                <option value="44">+44 UK</option>
                <option value="65">+65 Singapore</option>
              </CrmSelect>
            </label>
          </div>

          <label className="text-sm font-medium text-[var(--crm-ink)]">
            If phone or email already exists
            <CrmSelect
              className="mt-1.5 max-w-md"
              value={duplicatePolicy}
              onChange={(e) => setDuplicatePolicy(e.target.value as "skip" | "create")}
            >
              <option value="skip">Skip row (recommended)</option>
              <option value="create">Create another deal anyway</option>
            </CrmSelect>
          </label>

          <div className="overflow-x-auto rounded-lg border border-[var(--crm-line)]">
            <table className="w-full min-w-[640px] border-collapse text-sm">
              <thead>
                <tr className="bg-[var(--crm-soft)] text-left">
                  <th className="px-3 py-2 font-semibold">Lead field</th>
                  <th className="px-3 py-2 font-semibold">Spreadsheet column</th>
                </tr>
              </thead>
              <tbody>
                {(fields.length ? fields : parsed.fields).map((f) => (
                  <tr key={f.key} className="border-t border-[var(--crm-line)]">
                    <td className="px-3 py-2 align-top">
                      {f.label}
                      {f.required ? <span className="text-[var(--crm-danger)]"> *</span> : null}
                      {f.hint ? <p className="crm-muted m-0 text-xs">{f.hint}</p> : null}
                    </td>
                    <td className="px-3 py-2">
                      <CrmSelect
                        value={mapping[f.key] ?? ""}
                        onChange={(e) =>
                          setMapping((m) => ({
                            ...m,
                            [f.key]: e.target.value,
                          }))
                        }
                      >
                        <option value="">— Not mapped —</option>
                        {parsed.columns.map((col) => (
                          <option key={col} value={col}>
                            {col}
                          </option>
                        ))}
                      </CrmSelect>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <button
            type="button"
            className="crm-btn-quiet self-start text-sm"
            onClick={() => setMapping(parsed.suggestedMapping ?? {})}
          >
            Reset to auto-suggested mapping
          </button>

          <div>
            <h3 className="mb-2 text-sm font-semibold text-[var(--crm-ink)]">Preview (first rows)</h3>
            <div className="overflow-x-auto rounded-lg border border-[var(--crm-line)]">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="bg-[var(--crm-soft)]">
                    {parsed.columns.slice(0, 8).map((c) => (
                      <th key={c} className="whitespace-nowrap px-2 py-1.5 text-left font-semibold">
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {previewRows.map((row, i) => (
                    <tr key={i} className="border-t border-[var(--crm-line)]">
                      {parsed.columns.slice(0, 8).map((c) => (
                        <td key={c} className="max-w-[140px] truncate px-2 py-1.5">
                          {row[c] || "—"}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button type="button" className="crm-btn-quiet" onClick={() => setStep("source")} disabled={busy}>
              Back
            </button>
            <button
              type="button"
              className="crm-btn-primary inline-flex items-center gap-2"
              disabled={busy || !mappingValid}
              onClick={() => void onImport()}
            >
              {busy ? (
                <>
                  <CrmSpinner size="sm" className="inline border-[var(--crm-on-action)] border-t-transparent" />
                  Importing…
                </>
              ) : (
                `Import ${parsed.rows.length} leads`
              )}
            </button>
          </div>
        </section>
      ) : null}

      {step === "run" && busy ? (
        <p className="flex items-center gap-2 text-sm text-[var(--crm-ink-muted)]">
          <CrmSpinner size="sm" />
          Creating leads…
        </p>
      ) : null}

      {step === "done" && runSummary ? (
        <section className="rounded-xl border border-[var(--crm-line)] bg-[var(--crm-raised)] p-5">
          <h2 className="m-0 text-base font-semibold text-[var(--crm-ink)]">Import complete</h2>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
            <li>
              <strong>{runSummary.created}</strong> created
            </li>
            <li>
              <strong>{runSummary.skipped}</strong> skipped (empty or duplicate)
            </li>
            <li>
              <strong>{runSummary.failed}</strong> failed
            </li>
          </ul>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/admin/crm/leads" className="crm-btn-primary no-underline">
              View leads
            </Link>
            <button type="button" className="crm-btn-quiet" onClick={reset}>
              Import another file
            </button>
          </div>
        </section>
      ) : null}
    </div>
  );
}