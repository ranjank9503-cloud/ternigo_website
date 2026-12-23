"use client";

export type CrmCapacityRow = {
  agentId: string;
  displayName: string;
  crmRole?: string;
  load: number;
  max: number | null;
  atCapacity?: boolean;
};

export default function CrmCapacityBars({
  rows,
  title = "Open leads per person",
}: {
  rows: CrmCapacityRow[];
  title?: string;
}) {
  if (!rows.length) {
    return (
      <p className="crm-muted m-0 text-sm">
        No auto-assign agents configured. Edit assignment in settings.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <h2 className="font-display m-0 text-lg font-bold">{title}</h2>
      <ul className="m-0 grid gap-2.5 p-0">
        {rows.map((row) => {
          const max = row.max ?? 0;
          const pct =
            max > 0 ? Math.min(100, Math.round((row.load / max) * 100)) : row.load > 0 ? 100 : 0;
          const tone = row.atCapacity
            ? "bg-[var(--crm-danger)]"
            : pct >= 85
              ? "bg-[var(--crm-warning)]"
              : "bg-[var(--crm-accent)]";
          return (
            <li
              key={row.agentId}
              className="grid list-none items-center gap-3 text-sm sm:grid-cols-[minmax(0,1fr)_1fr_3.5rem]"
            >
              <span className="font-semibold">
                {row.displayName}
                {row.crmRole ? (
                  <span className="crm-muted font-normal"> · {row.crmRole.replace(/_/g, " ")}</span>
                ) : null}
              </span>
              <div className="h-2 overflow-hidden rounded-full bg-[var(--crm-surface-soft)]">
                <div className={`h-full rounded-full ${tone}`} style={{ width: `${pct}%` }} />
              </div>
              <span
                className={`text-right tabular-nums ${row.atCapacity ? "font-semibold text-[var(--crm-danger)]" : ""}`}
              >
                {row.max != null ? `${row.load}/${row.max}` : row.load}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}