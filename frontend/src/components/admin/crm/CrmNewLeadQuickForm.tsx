"use client";

import CrmField from "@/components/admin/crm/fm0/CrmField";
import CrmInput from "@/components/admin/crm/fm0/CrmInput";
import CrmSelect from "@/components/admin/crm/fm0/CrmSelect";
import {
  validateEmailOptional,
  validatePhone,
  validateRequired,
} from "@/components/admin/crm/fm0/crmValidators";
import {
  createManualLead,
  CrmRequestError,
  fetchCrmAgents,
  fetchTravellerForDeal,
  type CrmAgentOption,
  type CrmTravellerRecord,
} from "@/lib/adminCrmApi";
import { CrmSpinner } from "@/components/admin/crm/fm0/CrmLoading";
import { useEffect, useMemo, useState } from "react";

const SOURCE_OPTIONS: { id: string; label: string }[] = [
  { id: "website", label: "Website" },
  { id: "instagram", label: "Instagram" },
  { id: "meta_ad", label: "Meta ad" },
  { id: "whatsapp", label: "WhatsApp" },
  { id: "referral", label: "Referral" },
  { id: "walk_in", label: "Walk-in" },
  { id: "phone", label: "Phone call" },
];

const BUDGET_OPTIONS = [
  "",
  "Under ₹50k",
  "₹50k – 75k",
  "₹75k – 1L",
  "₹1L – 1.5L",
  "₹1.5L – 2L",
  "₹2L+",
];

function travelMonthOptions(): { value: string; label: string }[] {
  const out: { value: string; label: string }[] = [];
  const now = new Date();
  for (let i = 0; i < 24; i += 1) {
    const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
    const value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const label = d.toLocaleString("en-IN", { month: "long", year: "numeric" });
    out.push({ value, label });
  }
  return out;
}

function formatPhoneE164(countryCode: string, national: string): string {
  const digits = national.replace(/\D/g, "");
  const cc = countryCode.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith(cc)) return `+${digits}`;
  return `+${cc}${digits}`;
}

function Stepper({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (n: number) => void;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium text-[var(--crm-ink)]">{label}</span>
      <div className="flex h-11 items-center gap-2 rounded-xl border-[1.5px] border-[var(--crm-line-strong)] px-2">
        <button
          type="button"
          className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--crm-soft)] text-lg font-semibold leading-none"
          aria-label={`Fewer ${label.toLowerCase()}`}
          disabled={value <= min}
          onClick={() => onChange(Math.max(min, value - 1))}
        >
          −
        </button>
        <span className="min-w-[2rem] text-center text-sm font-semibold tabular-nums">{value}</span>
        <button
          type="button"
          className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--crm-soft)] text-lg font-semibold leading-none"
          aria-label={`More ${label.toLowerCase()}`}
          disabled={value >= max}
          onClick={() => onChange(Math.min(max, value + 1))}
        >
          +
        </button>
      </div>
    </div>
  );
}

export default function CrmNewLeadQuickForm({
  onCreated,
  onCancel,
}: {
  onCreated: (travellerId: string) => void;
  onCancel?: () => void;
}) {
  const monthOptions = useMemo(() => travelMonthOptions(), []);

  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [duplicateWarning, setDuplicateWarning] = useState<CrmTravellerRecord[] | null>(null);
  const [agents, setAgents] = useState<CrmAgentOption[]>([]);

  const [contactName, setContactName] = useState("");
  const [countryCode, setCountryCode] = useState("+91");
  const [contactPhone, setContactPhone] = useState("");
  const [whatsappOnNumber, setWhatsappOnNumber] = useState(true);
  const [contactEmail, setContactEmail] = useState("");
  const [manualSource, setManualSource] = useState("instagram");
  const [destinationLabel, setDestinationLabel] = useState("");
  const [travelMonth, setTravelMonth] = useState(monthOptions[0]?.value ?? "");
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);
  const [budget, setBudget] = useState("");
  const [assignTo, setAssignTo] = useState("");

  useEffect(() => {
    fetchCrmAgents()
      .then((list) => setAgents(list.filter((a) => a.isActive)))
      .catch(() => setAgents([]));
  }, []);

  const phoneE164 = formatPhoneE164(countryCode, contactPhone);

  const formValid =
    validateRequired(contactName) === null &&
    validatePhone(contactPhone) === null &&
    validateEmailOptional(contactEmail) === null;

  async function createWithMerge(intoId?: string) {
    setBusy(true);
    setError("");
    const noteParts: string[] = [];
    if (budget) noteParts.push(`Budget per person: ${budget}`);
    if (whatsappOnNumber) noteParts.push("WhatsApp on this number: yes");
    if (children > 0) noteParts.push(`Children: ${children}`);

    try {
      const result = await createManualLead({
        contactName: contactName.trim(),
        contactEmail: contactEmail.trim(),
        contactPhone: phoneE164 || contactPhone.trim(),
        destinationLabel: destinationLabel.trim(),
        manualSource,
        travelers: adults + children,
        departureDate: travelMonth ? `${travelMonth}-01` : undefined,
        notes: noteParts.length ? noteParts.join(" · ") : undefined,
        assignedTo: assignTo || undefined,
        tripContext: {
          adults,
          children,
          travelMonth: travelMonth || undefined,
          budgetPerPerson: budget || undefined,
          whatsappOnNumber,
        },
        confirmDuplicate: duplicateWarning != null && !intoId,
        mergeIntoTravellerId: intoId,
      });
      const traveller = await fetchTravellerForDeal(result.dealId);
      onCreated(traveller.id);
    } catch (err) {
      if (err instanceof CrmRequestError && err.status === 409 && err.duplicates?.length) {
        setDuplicateWarning(err.duplicates);
        setError("Duplicate traveller — merge into existing or create another deal.");
      } else {
        setError(err instanceof Error ? err.message : "Could not create lead.");
      }
      setBusy(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!formValid) {
      setError("Fix highlighted fields before saving.");
      return;
    }
    await createWithMerge(undefined);
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      {error ? <p className="text-sm text-[var(--crm-danger)]">{error}</p> : null}
      <p className="text-sm text-[var(--crm-ink-muted)]">
        Starts as <strong className="text-[var(--crm-ink)]">Pre-qualified · Untouched</strong>. The
        30-minute first-contact clock starts when you save.
      </p>

      {duplicateWarning?.length ? (
        <div
          className="rounded-xl border border-[var(--crm-warning-soft)] bg-[var(--crm-warning-soft)] p-3 text-sm text-[var(--crm-warning)]"
          role="status"
        >
          <p className="font-semibold">This traveller may already exist</p>
          <ul className="mt-2 space-y-2 text-[var(--crm-ink)]">
            {duplicateWarning.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center gap-2">
                <span>
                  {d.name} · {d.phoneE164 || d.email}
                </span>
                <button
                  type="button"
                  className="crm-btn-primary text-xs"
                  disabled={busy}
                  onClick={() => void createWithMerge(d.id)}
                >
                  Add journey to them
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            className="mt-2 text-xs font-semibold text-[var(--crm-accent)] underline"
            onClick={() => void createWithMerge(undefined)}
          >
            Create separate lead anyway
          </button>
        </div>
      ) : null}

      <CrmField label="Full name" name="contactName" required value={contactName} validate={validateRequired}>
        {(field) => (
          <CrmInput
            {...field}
            required
            autoComplete="name"
            value={contactName}
            onChange={(e) => setContactName(e.target.value)}
          />
        )}
      </CrmField>

      <div className="grid grid-cols-[96px_1fr] items-end gap-2">
        <CrmField label="Code" name="countryCode" value={countryCode}>
          {(field) => (
            <CrmSelect value={countryCode} onChange={(e) => setCountryCode(e.target.value)} {...field}>
              <option value="+91">+91</option>
              <option value="+1">+1</option>
              <option value="+44">+44</option>
              <option value="+65">+65</option>
              <option value="+971">+971</option>
            </CrmSelect>
          )}
        </CrmField>
        <CrmField
          label="Mobile number"
          name="contactPhone"
          required
          value={contactPhone}
          validate={validatePhone}
        >
          {(field) => (
            <CrmInput
              {...field}
              required
              type="tel"
              autoComplete="tel"
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
            />
          )}
        </CrmField>
      </div>

      <label className="flex cursor-pointer items-center gap-2.5 text-sm text-[var(--crm-ink)]">
        <input
          type="checkbox"
          className="h-[18px] w-[18px] accent-[var(--crm-ocean)]"
          checked={whatsappOnNumber}
          onChange={(e) => setWhatsappOnNumber(e.target.checked)}
        />
        This number is on WhatsApp
      </label>

      <CrmField
        label="Email (optional)"
        name="contactEmail"
        value={contactEmail}
        validate={validateEmailOptional}
      >
        {(field) => (
          <CrmInput
            {...field}
            type="email"
            autoComplete="email"
            placeholder="name@example.com"
            value={contactEmail}
            onChange={(e) => setContactEmail(e.target.value)}
          />
        )}
      </CrmField>

      <fieldset className="m-0 border-0 p-0">
        <legend className="mb-2 text-[15px] font-semibold text-[var(--crm-ink)]">Source</legend>
        <div className="flex flex-wrap gap-2">
          {SOURCE_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              className="crm-opt-pill"
              aria-pressed={manualSource === opt.id}
              onClick={() => setManualSource(opt.id)}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-col gap-3 border-t border-[var(--crm-line)] pt-4">
        <h3 className="m-0 text-base font-semibold text-[var(--crm-ink)]">
          Trip interest <span className="font-normal text-[var(--crm-ink-muted)]">· fill what you know</span>
        </h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <CrmField label="Destination" name="destinationLabel" value={destinationLabel}>
            {(field) => (
              <CrmInput
                {...field}
                value={destinationLabel}
                placeholder="e.g. Bali"
                onChange={(e) => setDestinationLabel(e.target.value)}
              />
            )}
          </CrmField>
          <label className="text-sm font-medium text-[var(--crm-ink)]">
            Travel month
            <CrmSelect
              className="mt-1.5"
              value={travelMonth}
              onChange={(e) => setTravelMonth(e.target.value)}
            >
              <option value="">Not sure yet</option>
              {monthOptions.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </CrmSelect>
          </label>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <Stepper label="Adults" value={adults} min={1} max={20} onChange={setAdults} />
          <Stepper label="Children" value={children} min={0} max={12} onChange={setChildren} />
          <label className="text-sm font-medium text-[var(--crm-ink)]">
            Budget per person
            <CrmSelect className="mt-1.5" value={budget} onChange={(e) => setBudget(e.target.value)}>
              {BUDGET_OPTIONS.map((b) => (
                <option key={b || "skip"} value={b}>
                  {b || "Select (optional)"}
                </option>
              ))}
            </CrmSelect>
          </label>
        </div>
        <label className="text-sm font-medium text-[var(--crm-ink)]">
          Assign to
          <CrmSelect className="mt-1.5" value={assignTo} onChange={(e) => setAssignTo(e.target.value)}>
            <option value="">Auto-assign (next available Travel Expert)</option>
            {agents.map((a) => (
              <option key={a.id} value={a.id} disabled={a.atCapacity}>
                {a.displayName}
                {a.atCapacity ? " · at capacity" : ""}
              </option>
            ))}
          </CrmSelect>
        </label>
      </div>

      <div className="mt-2 flex flex-wrap gap-2 border-t border-[var(--crm-line)] pt-4">
        {onCancel ? (
          <button type="button" className="crm-btn-quiet flex-1" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
        ) : null}
        <button
          type="submit"
          className="crm-btn-primary flex flex-1 items-center justify-center gap-2"
          disabled={busy || !formValid}
          aria-busy={busy}
        >
          {busy ? (
            <>
              <CrmSpinner size="sm" className="inline border-[var(--crm-on-action)] border-t-transparent" />
              Creating lead…
            </>
          ) : (
            "Create lead"
          )}
        </button>
      </div>
    </form>
  );
}