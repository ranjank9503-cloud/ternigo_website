"use client";

import {
  checkTravellerDedupe,
  mergeTravellers,
  type CrmTravellerRecord,
} from "@/lib/adminCrmApi";
import { useEffect, useState } from "react";

export default function CrmTravellerDedupePanel({
  traveller,
  onMerged,
}: {
  traveller: CrmTravellerRecord;
  onMerged: () => void;
}) {
  const [dupes, setDupes] = useState<CrmTravellerRecord[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    checkTravellerDedupe({
      phone: traveller.phoneE164,
      email: traveller.email,
      excludeId: traveller.id,
    })
      .then(setDupes)
      .catch(() => setDupes([]));
  }, [traveller.id, traveller.phoneE164, traveller.email]);

  if (dupes.length === 0) return null;

  async function mergeIntoPrimary(duplicateId: string) {
    if (
      !window.confirm(
        "Merge the other record into this profile? The duplicate will be removed.",
      )
    ) {
      return;
    }
    setBusy(true);
    setError("");
    try {
      await mergeTravellers(traveller.id, duplicateId);
      onMerged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Merge failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="crm-card border-[#f5c4c0] p-4">
      <h2 className="text-sm font-bold text-[var(--crm-danger)]">Possible duplicates</h2>
      {error ? <p className="mt-2 text-xs text-[var(--crm-danger)]">{error}</p> : null}
      <ul className="mt-2 space-y-2 text-sm">
        {dupes.map((d) => (
          <li key={d.id} className="flex flex-wrap items-center gap-2">
            <span>
              {d.name} · {d.status}
            </span>
            <button
              type="button"
              className="crm-btn-quiet text-xs"
              disabled={busy}
              onClick={() => void mergeIntoPrimary(d.id)}
            >
              Merge into this profile
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}