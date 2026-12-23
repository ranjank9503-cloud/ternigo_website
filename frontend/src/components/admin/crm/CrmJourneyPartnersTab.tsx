"use client";

import type { CrmJourneyRecord, DealDetail, JourneyPartnerLine } from "@/lib/adminCrmApi";
import { fetchJourneyPartnerLines, patchJourneyPartnerLine } from "@/lib/adminCrmApi";
import {
  buildJourneyChecklist,
  checklistIconClass,
  checklistIconGlyph,
} from "@/lib/crm/journeyChecklist";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

const STATUS_LABEL: Record<string, { label: string; className: string }> = {
  requested: { label: "Requested", className: "bg-[var(--crm-soft)] text-[var(--crm-ink-muted)]" },
  confirmed: { label: "✓ Confirmed", className: "bg-[#e3f4f2] text-[var(--crm-success)]" },
  voucher_ready: { label: "✓ Voucher ready", className: "bg-[#e3f4f2] text-[var(--crm-success)]" },
  cancelled: { label: "Cancelled", className: "bg-[#fdecea] text-[var(--crm-danger)]" },
};

function categoryTitle(category: string) {
  if (category === "flights") return "Flights";
  if (category === "dmc") return "DMC / hotels";
  if (category === "transfers") return "Transfers & activities";
  return category;
}

export default function CrmJourneyPartnersTab({
  detail,
  journey,
  opsId,
  onReload,
}: {
  detail: DealDetail | null;
  journey: CrmJourneyRecord;
  opsId?: string;
  onReload?: () => void | Promise<void>;
}) {
  const [lines, setLines] = useState<JourneyPartnerLine[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const checklist = useMemo(() => buildJourneyChecklist(detail, journey), [detail, journey]);
  const kitLines = checklist.filter((c) => ["deposit", "documents", "balance", "vouchers"].includes(c.id));

  const reloadLines = useCallback(async () => {
    const rows = await fetchJourneyPartnerLines(journey.id);
    setLines(rows);
  }, [journey.id]);

  useEffect(() => {
    reloadLines().catch(() => setLines([]));
  }, [reloadLines]);

  async function setLineStatus(line: JourneyPartnerLine, status: JourneyPartnerLine["status"]) {
    setBusyId(line.id);
    try {
      await patchJourneyPartnerLine(journey.id, line.id, { status });
      await reloadLines();
      await onReload?.();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
      <section className="crm-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 pb-1 pt-4">
          <h2 className="font-display m-0 text-lg font-bold">Confirmations (FM3)</h2>
          <span className="crm-muted text-[13px]">Requested → Confirmed → Voucher ready</span>
        </div>
        <table className="w-full min-w-[520px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-[var(--crm-line)] text-left text-[13px] text-[var(--crm-ink-muted)]">
              <th className="px-4 py-2">Item</th>
              <th className="px-4 py-2">Partner</th>
              <th className="px-4 py-2">Status</th>
              <th className="px-4 py-2" />
            </tr>
          </thead>
          <tbody>
            {lines.map((line) => {
              const chip = STATUS_LABEL[line.status] ?? STATUS_LABEL.requested;
              return (
                <tr key={line.id} className="border-b border-[var(--crm-line)] last:border-0">
                  <td className="px-4 py-3 font-semibold">{categoryTitle(line.category)}</td>
                  <td className="px-4 py-3">
                    <span className="block">{line.partnerName}</span>
                    {line.notes ? <span className="crm-muted text-[13px]">{line.notes}</span> : null}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`crm-chip h-[26px] min-h-0 ${chip.className}`}>{chip.label}</span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-2">
                      {line.status === "requested" ? (
                        <button
                          type="button"
                          className="text-[13px] font-semibold text-[var(--crm-accent)]"
                          disabled={busyId === line.id}
                          onClick={() => void setLineStatus(line, "confirmed")}
                        >
                          Confirm
                        </button>
                      ) : null}
                      {line.status === "confirmed" ? (
                        <button
                          type="button"
                          className="text-[13px] font-semibold text-[var(--crm-accent)]"
                          disabled={busyId === line.id}
                          onClick={() => void setLineStatus(line, "voucher_ready")}
                        >
                          Mark voucher ready
                        </button>
                      ) : null}
                      {opsId ? (
                        <Link
                          href={`/admin/crm/operations/${opsId}`}
                          className="text-[13px] font-semibold text-[var(--crm-ink-muted)]"
                        >
                          Ops
                        </Link>
                      ) : null}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="crm-muted px-5 pb-4 text-[13px]">
          Partner directory for contacts ·{" "}
          <Link href="/admin/crm/partners" className="font-semibold text-[var(--crm-accent)]">
            /admin/crm/partners
          </Link>
        </p>
      </section>

      <aside className="crm-card flex flex-col gap-3 p-5">
        <h2 className="font-display m-0 text-lg font-bold">Travel kit</h2>
        <span className="crm-muted text-xs font-bold tracking-wide uppercase">Unlocks when</span>
        {kitLines.map((line) => (
          <div key={line.id} className="flex items-center gap-2 text-sm">
            <span
              className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg text-xs font-bold ${checklistIconClass(line.state)}`}
            >
              {checklistIconGlyph(line.state)}
            </span>
            <span>{line.title}</span>
          </div>
        ))}
        <p className="crm-muted m-0 border-t border-[var(--crm-line)] pt-3 text-[13px]">
          Voucher PDF delivery in traveller portal follows ready-to-travel gate +{" "}
          <span className="font-semibold">voucher_ready</span> on all partner lines.
        </p>
      </aside>
    </div>
  );
}