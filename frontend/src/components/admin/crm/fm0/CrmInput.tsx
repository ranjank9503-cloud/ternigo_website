"use client";

export default function CrmInput({
  className = "",
  "aria-invalid": ariaInvalid,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={`w-full rounded-lg border bg-[var(--crm-raised)] px-3 py-2 text-sm text-[var(--crm-ink)] ${
        ariaInvalid
          ? "border-[var(--crm-danger)]"
          : "border-[var(--crm-line-strong)]"
      } ${className}`}
      aria-invalid={ariaInvalid}
      {...props}
    />
  );
}