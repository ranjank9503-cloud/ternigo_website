"use client";

import { useRouter } from "next/navigation";
import { crmSearchPlaceholder } from "@/lib/crm/crmNavConfig";
import type { CrmRole } from "@/lib/crm/crmRole";

export default function CrmTopBar({
  role,
  showPrimaryLead = true,
  onNewLead,
}: {
  role: CrmRole;
  showPrimaryLead?: boolean;
  onNewLead?: () => void;
}) {
  const router = useRouter();
  return (
    <header className="flex flex-wrap items-center gap-4 border-b border-[var(--crm-line)] bg-[var(--crm-raised)] px-4 py-3.5 lg:px-8">
      <label className="flex h-11 max-w-[520px] min-w-[min(100%,16rem)] flex-[1_1_320px] items-center gap-2.5 rounded-full border-[1.5px] border-[var(--crm-line-strong)] bg-[var(--crm-surface)] px-3.5 text-[var(--crm-ink-muted)]">
        <svg
          className="h-5 w-5 shrink-0 stroke-current fill-none stroke-2"
          viewBox="0 0 24 24"
          aria-hidden
        >
          <circle cx="11" cy="11" r="7" />
          <path d="m21 21-4.3-4.3" />
        </svg>
        <span className="sr-only">Search</span>
        <input
          type="search"
          placeholder={crmSearchPlaceholder(role)}
          className="min-w-0 flex-1 border-0 bg-transparent text-[15px] text-[var(--crm-ink)] outline-none"
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              const q = (e.target as HTMLInputElement).value.trim();
              if (q) router.push(`/admin/crm/customers?q=${encodeURIComponent(q)}`);
            }
          }}
        />
      </label>

      <div className="ml-auto flex items-center gap-3">
        <button type="button" className="crm-icon-btn" aria-label="Notifications">
          <svg
            className="h-5 w-5 stroke-current fill-none stroke-2"
            viewBox="0 0 24 24"
            aria-hidden
          >
            <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0" />
          </svg>
        </button>
        {showPrimaryLead ? (
          <button type="button" className="crm-btn-primary" onClick={() => onNewLead?.()}>
            + New lead
          </button>
        ) : null}
      </div>
    </header>
  );
}