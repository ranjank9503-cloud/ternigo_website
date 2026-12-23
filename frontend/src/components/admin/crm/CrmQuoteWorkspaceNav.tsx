"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { suffix: "build", label: "Builder" },
  { suffix: "revise", label: "Revise" },
  { suffix: "send", label: "Review & send" },
  { suffix: "compare", label: "Versions" },
] as const;

export default function CrmQuoteWorkspaceNav({
  dealId,
  highlightRevise = false,
}: {
  dealId: string;
  highlightRevise?: boolean;
}) {
  const pathname = usePathname() ?? "";
  return (
    <nav
      aria-label="Quote workflow"
      className="flex gap-1 overflow-x-auto border-b border-[var(--crm-line)]"
    >
      {TABS.map((t) => {
        const href = `/admin/crm/quotes/${dealId}/${t.suffix}`;
        const on = pathname.includes(`/${t.suffix}`);
        const pulse = highlightRevise && t.suffix === "revise" && !on;
        return (
          <Link
            key={t.suffix}
            href={href}
            aria-current={on ? "page" : undefined}
            className={`inline-flex h-10 shrink-0 items-center rounded-t-xl border border-b-0 px-4 text-sm font-semibold no-underline ${
              on
                ? "border-[var(--crm-line)] bg-white text-[var(--crm-ink)] shadow-[inset_0_3px_0_var(--crm-ink)]"
                : pulse
                  ? "border-[var(--crm-danger)] bg-[#fdecea] text-[var(--crm-danger)]"
                  : "border-transparent bg-[var(--crm-surface)] text-[var(--crm-ink-muted)] hover:text-[var(--crm-ink)]"
            }`}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}