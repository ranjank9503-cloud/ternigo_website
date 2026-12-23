"use client";

export default function CrmSelect({
  className = "",
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={`mt-1 w-full rounded-lg border border-[var(--crm-line-strong)] bg-[var(--crm-raised)] px-3 py-2 text-sm text-[var(--crm-ink)] ${className}`}
      {...props}
    >
      {children}
    </select>
  );
}