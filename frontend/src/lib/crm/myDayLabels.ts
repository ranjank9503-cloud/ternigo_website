export function bookingsNeedYouTagClass(reason: string) {
  const r = reason.toLowerCase();
  if (r.includes("overdue") || r.includes("balance")) {
    return { tag: "crm-tag--danger", avatar: "bg-[var(--crm-danger-soft)] text-[var(--crm-danger)]" };
  }
  if (r.includes("ready")) {
    return { tag: "crm-tag--success", avatar: "bg-[var(--crm-success-soft)] text-[var(--crm-success)]" };
  }
  return { tag: "crm-tag--warning", avatar: "bg-[var(--crm-warning-soft)] text-[var(--crm-warning)]" };
}