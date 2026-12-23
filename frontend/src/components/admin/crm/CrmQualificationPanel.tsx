"use client";

import CrmField from "@/components/admin/crm/fm0/CrmField";
import CrmInput from "@/components/admin/crm/fm0/CrmInput";
import CrmSelect from "@/components/admin/crm/fm0/CrmSelect";
import { CrmRequestError, patchTraveller, type CrmTravellerRecord } from "@/lib/adminCrmApi";
import { useState } from "react";

const BUDGET_OPTIONS = ["35k-50k", "50k-85k", "85k-1.5L", "1.5L+"];

export default function CrmQualificationPanel({
  traveller,
  onSaved,
}: {
  traveller: CrmTravellerRecord;
  onSaved: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const q = traveller.qualification;

  async function save(patch: Partial<CrmTravellerRecord>) {
    setBusy(true);
    setError("");
    try {
      await patchTraveller(traveller.id, { ...patch, version: traveller.version });
      onSaved();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not save.";
      setError(msg);
      if (err instanceof CrmRequestError && err.status === 409) {
        onSaved();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="crm-card p-5">
      <h2 className="text-sm font-bold text-[var(--crm-ink)]">Qualification (6 fields)</h2>
      {q ? (
        <p className="mt-1 text-xs text-[var(--crm-ink-muted)]">
          {q.complete}/{q.total} complete
          {traveller.score != null ? ` · score ${traveller.score} (need ${q.qualifyThreshold}+)` : ""}
        </p>
      ) : null}
      {q?.missing.length ? (
        <p className="mt-1 text-xs text-[var(--crm-warning)]">Missing: {q.missing.join(", ")}</p>
      ) : null}
      {error ? <p className="mt-2 text-xs text-[var(--crm-danger)]">{error}</p> : null}

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <CrmField label="Destination" name="destinationLabel" value={traveller.destinationLabel}>
          {(field) => (
            <CrmInput
              {...field}
              className="text-sm"
              defaultValue={traveller.destinationLabel}
              disabled={busy}
              onBlur={(e) => {
                field.onBlur();
                if (e.target.value.trim() !== traveller.destinationLabel) {
                  void save({ destinationLabel: e.target.value.trim() });
                }
              }}
            />
          )}
        </CrmField>
        <label className="text-xs font-medium text-[var(--crm-ink-muted)]">
          Budget band
          <CrmSelect
            className="text-sm"
            defaultValue={traveller.budgetBand || ""}
            disabled={busy}
            onChange={(e) => void save({ budgetBand: e.target.value })}
          >
            <option value="">Select…</option>
            {BUDGET_OPTIONS.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </CrmSelect>
        </label>
        <CrmField label="Departure date" name="departureDate" value={traveller.departureDate ?? ""}>
          {(field) => (
            <CrmInput
              {...field}
              type="date"
              className="text-sm"
              defaultValue={traveller.departureDate ?? ""}
              disabled={busy}
              onBlur={(e) => {
                field.onBlur();
                if ((e.target.value || null) !== (traveller.departureDate ?? null)) {
                  void save({ departureDate: e.target.value || null });
                }
              }}
            />
          )}
        </CrmField>
        <CrmField
          label="Travellers (pax)"
          name="travelersCount"
          value={String(traveller.travelersCount ?? "")}
        >
          {(field) => (
            <CrmInput
              {...field}
              type="number"
              min={1}
              className="text-sm"
              defaultValue={traveller.travelersCount ?? ""}
              disabled={busy}
              onBlur={(e) => {
                field.onBlur();
                const n = Number(e.target.value);
                if (Number.isFinite(n) && n !== traveller.travelersCount) {
                  void save({ travelersCount: n });
                }
              }}
            />
          )}
        </CrmField>
        <CrmField label="Lead source" name="leadSource" value={traveller.leadSource ?? ""}>
          {(field) => (
            <CrmInput
              {...field}
              className="text-sm"
              defaultValue={traveller.leadSource ?? ""}
              disabled={busy}
              onBlur={(e) => {
                field.onBlur();
                if (e.target.value.trim() !== (traveller.leadSource ?? "")) {
                  void save({ leadSource: e.target.value.trim() });
                }
              }}
            />
          )}
        </CrmField>
        <CrmField label="Decision maker" name="decisionMaker" value={traveller.decisionMaker ?? ""}>
          {(field) => (
            <CrmInput
              {...field}
              className="text-sm"
              defaultValue={traveller.decisionMaker ?? ""}
              disabled={busy}
              onBlur={(e) => {
                field.onBlur();
                if (e.target.value.trim() !== (traveller.decisionMaker ?? "")) {
                  void save({ decisionMaker: e.target.value.trim() });
                }
              }}
            />
          )}
        </CrmField>
      </div>
    </section>
  );
}