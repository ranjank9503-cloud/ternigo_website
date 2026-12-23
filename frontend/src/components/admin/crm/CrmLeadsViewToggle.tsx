import Link from "next/link";

export default function CrmLeadsViewToggle({ active }: { active: "board" | "list" }) {
  return (
    <div className="crm-segmented" role="group" aria-label="View">
      {active === "board" ? (
        <span
          aria-current="page"
          className="inline-flex h-9 items-center rounded-full bg-white px-[18px] text-sm font-semibold text-[var(--crm-ink)] shadow-sm"
        >
          Board
        </span>
      ) : (
        <Link
          href="/admin/crm/leads/board"
          className="inline-flex h-9 items-center rounded-full px-[18px] text-sm font-semibold text-[var(--crm-ink-muted)] no-underline"
        >
          Board
        </Link>
      )}
      {active === "list" ? (
        <span
          aria-current="page"
          className="inline-flex h-9 items-center rounded-full bg-white px-[18px] text-sm font-semibold text-[var(--crm-ink)] shadow-sm"
        >
          List
        </span>
      ) : (
        <Link
          href="/admin/crm/leads"
          className="inline-flex h-9 items-center rounded-full px-[18px] text-sm font-semibold text-[var(--crm-ink-muted)] no-underline"
        >
          List
        </Link>
      )}
    </div>
  );
}