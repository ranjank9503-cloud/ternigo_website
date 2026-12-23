"use client";

import { useId, useState } from "react";

export default function CrmField({
  label,
  name,
  required,
  value = "",
  validate,
  children,
  className = "",
}: {
  label: string;
  name: string;
  required?: boolean;
  value?: string;
  validate?: (value: string) => string | null;
  children: (props: {
    id: string;
    "aria-invalid"?: boolean;
    "aria-describedby"?: string;
    onBlur: () => void;
  }) => React.ReactNode;
  className?: string;
}) {
  const autoId = useId();
  const fieldId = name || autoId;
  const errorId = `${fieldId}-error`;
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function runValidate() {
    const v = String(value ?? "");
    if (required && !v.trim()) return "Required";
    if (validate) return validate(v);
    return null;
  }

  function onBlur() {
    setTouched(true);
    setError(runValidate());
  }

  const showError = touched && error;

  return (
    <label className={`block text-sm ${className}`}>
      <span className="font-medium text-[var(--crm-ink)]">
        {label}
        {required ? <span className="text-[var(--crm-danger)]"> *</span> : null}
      </span>
      <div className="mt-1">
        {children({
          id: fieldId,
          "aria-invalid": showError ? true : undefined,
          "aria-describedby": showError ? errorId : undefined,
          onBlur,
        })}
      </div>
      {showError ? (
        <p id={errorId} className="mt-1 text-xs text-[var(--crm-danger)]" role="alert">
          {error}
        </p>
      ) : null}
    </label>
  );
}