export function telHref(e164: string) {
  const digits = e164.replace(/\D/g, "");
  if (!digits) return undefined;
  return `tel:+${digits}`;
}

export function whatsappHref(e164: string) {
  const digits = e164.replace(/\D/g, "");
  if (!digits) return undefined;
  return `https://wa.me/${digits}`;
}

export function mailtoHref(email: string) {
  const trimmed = email.trim();
  if (!trimmed) return undefined;
  return `mailto:${trimmed}`;
}