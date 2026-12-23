export function validateRequired(value: string): string | null {
  return String(value ?? "").trim() ? null : "Required";
}

export function validateEmail(value: string): string | null {
  const v = String(value ?? "").trim();
  if (!v) return "Required";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return "Enter a valid email";
  return null;
}

export function validateEmailOptional(value: string): string | null {
  const v = String(value ?? "").trim();
  if (!v) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return "Enter a valid email";
  return null;
}

export function validatePhone(value: string): string | null {
  const digits = String(value ?? "").replace(/\D/g, "");
  if (digits.length < 10) return "Enter a valid mobile number (10+ digits)";
  return null;
}