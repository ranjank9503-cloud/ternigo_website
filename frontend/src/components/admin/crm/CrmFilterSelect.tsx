"use client";

type Option = { value: string; label: string };

export default function CrmFilterSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: Option[];
  onChange: (value: string) => void;
}) {
  const active = Boolean(value);
  const current = options.find((o) => o.value === value)?.label ?? "All";
  return (
    <label className="crm-filter-pill cursor-pointer gap-1.5 pr-2">
      <span>{label}:</span>
      <select
        className="max-w-[140px] border-none bg-transparent p-0 text-sm font-semibold outline-none"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={`${label} filter`}
      >
        {options.map((o) => (
          <option key={o.value || "__all"} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <span className={active ? "text-[var(--crm-accent)]" : "crm-muted"} aria-hidden>
        {active ? "●" : "▾"}
      </span>
      <span className="sr-only">{current}</span>
    </label>
  );
}