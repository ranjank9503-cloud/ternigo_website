"use client";

export default function CrmFunnelBars({
  title,
  items,
}: {
  title: string;
  items: { label: string; count: number }[];
}) {
  const max = Math.max(1, ...items.map((i) => i.count));
  return (
    <section className="crm-card p-5">
      <h2 className="font-display m-0 text-lg font-bold">{title}</h2>
      <ul className="m-0 mt-4 list-none space-y-2 p-0">
        {items.map((item) => (
          <li key={item.label}>
            <div className="mb-1 flex justify-between text-sm">
              <span className="capitalize">{item.label.replace(/_/g, " ")}</span>
              <b className="tabular-nums">{item.count}</b>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-[var(--crm-line)]">
              <div
                className="h-full rounded-full bg-[var(--crm-accent)]"
                style={{ width: `${Math.round((item.count / max) * 100)}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}