"use client";

import type { CrmTravellerRecord, DealDetail } from "@/lib/adminCrmApi";
import {
  buildJourneyDocumentSections,
  checklistIconClass,
  checklistIconGlyph,
  type JourneyDocumentSection,
} from "@/lib/crm/journeyDocuments";
import CrmJourneyCoTravellersPanel from "@/components/admin/crm/CrmJourneyCoTravellersPanel";
import CrmJourneyPortalUploads from "@/components/admin/crm/CrmJourneyPortalUploads";
import { fetchDealDocumentRules, type Fm6DocumentRules } from "@/lib/adminCrmApi";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

type Props = {
  detail: DealDetail | null;
  traveller: CrmTravellerRecord | null;
  opsId?: string;
  dealId: string | null;
  journeyId?: string;
  onRequestMissing?: () => void;
};

export default function CrmJourneyDocumentsTab({
  detail,
  traveller,
  opsId,
  dealId,
  journeyId,
  onRequestMissing,
}: Props) {
  const [fm6, setFm6] = useState<Fm6DocumentRules | null>(null);

  useEffect(() => {
    if (!dealId) {
      setFm6(null);
      return;
    }
    fetchDealDocumentRules(dealId)
      .then(setFm6)
      .catch(() => setFm6(null));
  }, [dealId]);

  const sections = useMemo(
    () => buildJourneyDocumentSections(detail, traveller),
    [detail, traveller],
  );
  const openCount = useMemo(() => {
    let n = 0;
    for (const sec of sections) {
      for (const it of sec.items) {
        if (it.state === "warn" || it.state === "blocked" || it.state === "pending") n += 1;
      }
    }
    return n;
  }, [sections]);

  const verifiedCount = useMemo(() => {
    let v = 0;
    let t = 0;
    for (const sec of sections) {
      if (sec.id === "issued") continue;
      for (const it of sec.items) {
        t += 1;
        if (it.state === "done") v += 1;
      }
    }
    return { v, t };
  }, [sections]);

  const reviewItem = useMemo(() => {
    for (const sec of sections) {
      const found = sec.items.find((i) => i.state === "warn");
      if (found) return { section: sec.heading, item: found };
    }
    return null;
  }, [sections]);

  const departure = detail?.tripOperation?.departureDate ?? detail?.deal?.departureDate;
  const neededBy =
    departure != null
      ? (() => {
          const d = new Date(departure);
          d.setDate(d.getDate() - 14);
          return d.toLocaleDateString("en-IN", { dateStyle: "medium" });
        })()
      : null;

  return (
    <div className="flex flex-col gap-5">
      {dealId ? <CrmJourneyPortalUploads dealId={dealId} /> : null}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <p className="crm-muted m-0 text-sm">
          Checklist derived from destination template + trip ops stage ·{" "}
          {verifiedCount.t > 0 ? `${verifiedCount.v} of ${verifiedCount.t} verified` : "awaiting handover"}
          {neededBy ? ` · needed by ${neededBy} (T-14)` : ""}
        </p>
        {openCount > 0 ? (
          <button type="button" className="crm-btn-primary text-sm" onClick={onRequestMissing}>
            Request the {openCount} missing
          </button>
        ) : (
          <span className="crm-chip bg-[#e3f4f2] text-[var(--crm-success)] h-[34px] min-h-0">
            All traveller docs green
          </span>
        )}
      </div>

      {journeyId ? <CrmJourneyCoTravellersPanel journeyId={journeyId} /> : null}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
        <DocumentSectionsList sections={sections} />

        <aside className="crm-card flex flex-col gap-3.5 p-5">
          {reviewItem ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display m-0 text-lg font-bold">Review · {reviewItem.item.title}</h2>
                <span className="crm-chip crm-chip--overdue h-[26px] min-h-0">Needs action</span>
              </div>
              <div
                className="grid h-[150px] place-items-center rounded-xl bg-[var(--crm-mist)] text-sm text-[var(--crm-ink-muted)]"
                role="img"
                aria-label="Document preview placeholder"
              >
                Upload preview · portal L5b
              </div>
              <p className="crm-muted m-0 text-sm">{reviewItem.item.detail}</p>
              <div className="flex flex-wrap gap-1.5">
                {["Blurry", "Cut off", "Expired", "Name mismatch", "Wrong document"].map((reason, i) => (
                  <span
                    key={reason}
                    className={`crm-chip h-[30px] min-h-0 text-xs ${i === 0 ? "bg-[var(--crm-ink)] text-white" : "bg-[var(--crm-mist)] text-[var(--crm-ink)]"}`}
                  >
                    {i === 0 ? `✓ ${reason}` : reason}
                  </span>
                ))}
              </div>
              {opsId ? (
                <Link
                  href={`/admin/crm/operations/${opsId}`}
                  className="crm-btn-secondary text-center text-sm no-underline"
                >
                  Verify in trip ops
                </Link>
              ) : null}
            </>
          ) : (
            <>
              <h2 className="font-display m-0 text-lg font-bold">Document review</h2>
              <p className="crm-muted m-0 text-sm">
                When travellers upload on the portal, rejected items appear here for quick re-request with
                template reasons.
              </p>
            </>
          )}
          <div className="border-t border-[var(--crm-line)] pt-3 text-[13px]">
            <b className="text-sm">FM6 · destination rules</b>
            <p className="crm-muted mt-2 m-0">
              {fm6?.ruleSummary ??
                "Passport must be valid 6 months after return or the ready-to-travel gate stays closed."}
            </p>
            {fm6?.requiredDocTypes?.length ? (
              <p className="crm-muted mt-2 m-0">
                Required: {fm6.requiredDocTypes.join(", ")}
              </p>
            ) : null}
            <p className="crm-muted mt-2 m-0">
              {fm6?.maskingNote ??
                "Numbers are masked on staff lists. Files visible to owner + Team Lead."}{" "}
              Retention {fm6?.retentionDays ?? 90} days after return.
            </p>
          </div>
          {dealId ? (
            <Link href={`/admin/crm/requests/${dealId}`} className="text-sm font-semibold text-[var(--crm-accent)]">
              Legacy deal workspace →
            </Link>
          ) : null}
        </aside>
      </div>
    </div>
  );
}

function DocumentSectionsList({ sections }: { sections: JourneyDocumentSection[] }) {
  return (
    <div className="flex flex-col gap-5">
      {sections.map((sec) => (
        <section key={sec.id} className="crm-card px-5 py-2" aria-labelledby={`doc-sec-${sec.id}`}>
          <div className="flex flex-wrap items-center justify-between gap-2 py-3">
            <h2 id={`doc-sec-${sec.id}`} className="font-display m-0 text-lg font-bold">
              {sec.heading}
            </h2>
            <span className={sec.id === "issued" ? "crm-muted text-[13px]" : "crm-chip crm-chip--today h-[26px] min-h-0"}>
              {sec.progressLabel}
            </span>
          </div>
          {sec.items.map((it) => (
            <div
              key={it.id}
              className={`flex items-center gap-3 border-b border-[var(--crm-line)] py-3 text-sm last:border-0 ${
                it.state === "warn" ? "bg-[var(--crm-surface)] -mx-5 px-5" : ""
              }`}
            >
              <span
                className={`grid h-8 w-8 shrink-0 place-items-center rounded-[10px] text-sm font-bold ${checklistIconClass(it.state)}`}
                aria-hidden
              >
                {checklistIconGlyph(it.state)}
              </span>
              <div className="min-w-0 flex-1">
                <b className="block">{it.title}</b>
                <span className="crm-muted text-[13px]">{it.detail}</span>
              </div>
              <span className={`${it.chipClass} h-[26px] min-h-0 shrink-0`}>{it.chipLabel}</span>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}