"use client";

import type { CrmTravellerRecord } from "@/lib/adminCrmApi";
import { telHref, whatsappHref } from "@/lib/crm/contactLinks";
import {
  followUpChipClass,
  formatFollowUpLabel,
  stageChipClass,
  stageLabel,
  travellerDetailLine,
  travellerInitials,
} from "@/lib/crm/leadsListUtils";
import Link from "next/link";

function detailHref(t: CrmTravellerRecord) {
  return `/admin/crm/leads/${t.id}`;
}

export default function CrmTravellerQueueList({
  travellers,
  emptyMessage = "Nothing in this queue.",
  highlightOverdue = false,
  showQualification = false,
  variant = "cards",
  onLogOutcome,
}: {
  travellers: CrmTravellerRecord[];
  emptyMessage?: string;
  highlightOverdue?: boolean;
  showQualification?: boolean;
  /** `rows` matches design 01 follow-up queue (Main.dc.html). */
  variant?: "cards" | "rows";
  onLogOutcome?: (traveller: CrmTravellerRecord) => void;
}) {
  if (travellers.length === 0) {
    return <p className="crm-muted px-6 py-10 text-center text-sm">{emptyMessage}</p>;
  }

  if (variant === "cards") {
    return (
      <div className="flex flex-col gap-2">
        {travellers.map((t) => (
          <Link
            key={t.id}
            href={detailHref(t)}
            className="crm-card flex flex-wrap items-center justify-between gap-3 px-4 py-3 transition hover:shadow-md"
          >
            <div className="min-w-0 flex-1">
              <RowHeader t={t} linkName={false} />
              <p className="crm-muted text-sm">{travellerDetailLine(t)}</p>
              {t.lastNote ? (
                <p className="mt-1 line-clamp-2 text-sm text-[var(--crm-ink)]">{t.lastNote}</p>
              ) : null}
              {showQualification && t.qualification ? (
                <p className="mt-1 text-xs font-medium text-[var(--crm-ocean)]">
                  Qualification {t.qualification.complete}/{t.qualification.total}
                  {t.score != null ? ` · score ${t.score}` : ""}
                  {t.qualification.readyToHandoff ? " · ready to hand off" : ""}
                </p>
              ) : null}
            </div>
            <span className={`crm-chip ${followUpChipClass(t, highlightOverdue)}`}>
              {formatFollowUpLabel(t.nextFollowUpAt, highlightOverdue)}
            </span>
          </Link>
        ))}
      </div>
    );
  }

  return (
    <div className="divide-y divide-[var(--crm-line)]">
      {travellers.map((t) => (
        <QueueRow
          key={t.id}
          t={t}
          highlightOverdue={highlightOverdue}
          showQualification={showQualification}
          onLogOutcome={onLogOutcome}
        />
      ))}
    </div>
  );
}

function QueueRow({
  t,
  highlightOverdue,
  showQualification,
  onLogOutcome,
}: {
  t: CrmTravellerRecord;
  highlightOverdue: boolean;
  showQualification: boolean;
  onLogOutcome?: (traveller: CrmTravellerRecord) => void;
}) {
  const tel = telHref(t.phoneE164);
  const wa = whatsappHref(t.phoneE164);

  return (
    <div className="flex flex-wrap items-center gap-4 px-6 py-4">
      <span className="crm-avatar">{travellerInitials(t.name)}</span>
      <div className="flex min-w-[200px] flex-1 flex-col gap-1">
        <RowHeader t={t} />
        <p className="crm-muted text-sm">{travellerDetailLine(t)}</p>
        {t.lastNote ? <p className="text-sm text-[var(--crm-ink)]">{t.lastNote}</p> : null}
        {showQualification && t.qualification ? (
          <p className="text-xs font-medium text-[var(--crm-ocean)]">
            Qualification {t.qualification.complete}/{t.qualification.total}
            {t.score != null ? ` · score ${t.score}` : ""}
          </p>
        ) : null}
      </div>
      <span className={`crm-chip ${followUpChipClass(t, highlightOverdue)}`}>
        {formatFollowUpLabel(t.nextFollowUpAt, highlightOverdue)}
      </span>
      <RowActions tel={tel} wa={wa} t={t} onLogOutcome={onLogOutcome} />
    </div>
  );
}

function RowHeader({ t, linkName = true }: { t: CrmTravellerRecord; linkName?: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {linkName ? (
        <Link
          href={detailHref(t)}
          className="font-semibold text-[var(--crm-ink)] no-underline hover:text-[var(--crm-accent)]"
        >
          {t.name || "Unnamed lead"}
        </Link>
      ) : (
        <span className="font-semibold text-[var(--crm-ink)]">{t.name || "Unnamed lead"}</span>
      )}
      <span className={`crm-chip h-[22px] min-h-0 ${stageChipClass(t.stage)}`}>{stageLabel(t.stage)}</span>
      <span className="crm-muted text-sm">{t.status}</span>
    </div>
  );
}

function RowActions({
  tel,
  wa,
  t,
  onLogOutcome,
}: {
  tel?: string;
  wa?: string;
  t: CrmTravellerRecord;
  onLogOutcome?: (traveller: CrmTravellerRecord) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {tel ? (
        <a className="crm-icon-btn" href={tel} aria-label={`Call ${t.name}`}>
          <IconPhone />
        </a>
      ) : null}
      {wa ? (
        <a
          className="crm-icon-btn"
          href={wa}
          target="_blank"
          rel="noreferrer"
          aria-label={`WhatsApp ${t.name}`}
        >
          <IconChat />
        </a>
      ) : null}
      {onLogOutcome ? (
        <button type="button" className="crm-btn-quiet h-11 text-sm" onClick={() => onLogOutcome(t)}>
          Log outcome
        </button>
      ) : (
        <Link href={detailHref(t)} className="crm-btn-quiet h-11 text-sm">
          Open lead
        </Link>
      )}
    </div>
  );
}

function IconPhone() {
  return (
    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z" />
    </svg>
  );
}

function IconChat() {
  return (
    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M21 11.5a8.4 8.4 0 0 1-12.3 7.5L3 21l2-5.7A8.4 8.4 0 1 1 21 11.5z" />
    </svg>
  );
}