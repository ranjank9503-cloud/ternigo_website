"use client";

import CrmDrawer from "@/components/admin/crm/fm0/CrmDrawer";
import CrmField from "@/components/admin/crm/fm0/CrmField";
import CrmInput from "@/components/admin/crm/fm0/CrmInput";
import CrmSelect from "@/components/admin/crm/fm0/CrmSelect";
import { createPartnerRoster, type CrmPartnerRosterEntry } from "@/lib/adminCrmApi";
import { useEffect, useState } from "react";

const CATEGORIES = [
  { value: "dmc", label: "Local expert (DMC)" },
  { value: "hotels", label: "Hotels / stays" },
  { value: "transport", label: "Transport" },
  { value: "activities", label: "Activities" },
  { value: "flights", label: "Flights" },
];

export default function CrmPartnerFormDrawer({
  open,
  onClose,
  onCreated,
  defaultDestination = "",
  defaultCategory = "dmc",
}: {
  open: boolean;
  onClose: () => void;
  onCreated?: (partner: CrmPartnerRosterEntry) => void;
  defaultDestination?: string;
  defaultCategory?: string;
}) {
  const [name, setName] = useState("");
  const [category, setCategory] = useState(defaultCategory);
  const [destinationLabel, setDestinationLabel] = useState(defaultDestination);
  const [contactName, setContactName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setDestinationLabel(defaultDestination);
      setCategory(defaultCategory);
    }
  }, [open, defaultDestination, defaultCategory]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await createPartnerRoster({
        name,
        category,
        destinationLabel,
        contactName,
        email,
        phone,
        notes,
      });
      onCreated?.(result.partner);
      setName("");
      setContactName("");
      setEmail("");
      setPhone("");
      setNotes("");
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save partner.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <CrmDrawer
      open={open}
      onClose={onClose}
      title="Add travel partner"
      description="FM3 · Directory entry for DMC, transport, flights, and activities."
    >
      <form onSubmit={(e) => void onSubmit(e)} className="flex flex-1 flex-col gap-4 overflow-y-auto p-5">
        {error ? <p className="text-sm text-[var(--crm-danger)]">{error}</p> : null}
        <CrmField label="Partner name" name="partnerName" required value={name}>
          {(field) => (
            <CrmInput {...field} value={name} onChange={(e) => setName(e.target.value)} />
          )}
        </CrmField>
        <label className="block text-sm">
          <span className="font-medium text-[var(--crm-ink)]">Type</span>
          <CrmSelect value={category} onChange={(e) => setCategory(e.target.value)}>
            {CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </CrmSelect>
        </label>
        <CrmField label="Destination" name="destination" value={destinationLabel}>
          {(field) => (
            <CrmInput
              {...field}
              value={destinationLabel}
              onChange={(e) => setDestinationLabel(e.target.value)}
              placeholder="e.g. Bali · Indonesia"
            />
          )}
        </CrmField>
        <CrmField label="Contact name" name="contactName" value={contactName}>
          {(field) => (
            <CrmInput {...field} value={contactName} onChange={(e) => setContactName(e.target.value)} />
          )}
        </CrmField>
        <CrmField label="Email" name="email" value={email}>
          {(field) => (
            <CrmInput
              {...field}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          )}
        </CrmField>
        <CrmField label="Phone / WhatsApp" name="phone" value={phone}>
          {(field) => (
            <CrmInput {...field} value={phone} onChange={(e) => setPhone(e.target.value)} />
          )}
        </CrmField>
        <label className="block text-sm">
          <span className="font-medium text-[var(--crm-ink)]">Contract notes</span>
          <textarea
            className="crm-input mt-1 min-h-[80px] w-full text-sm"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </label>
        <div className="mt-auto flex gap-2 pt-2">
          <button type="button" className="crm-btn-quiet flex-1" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="crm-btn-primary flex-1" disabled={busy}>
            Save partner
          </button>
        </div>
      </form>
    </CrmDrawer>
  );
}