"use client";

import { useEffect } from "react";

export default function CrmDrawer({
  open,
  title,
  description,
  onClose,
  children,
  widthClass = "max-w-lg",
}: {
  open: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  children: React.ReactNode;
  widthClass?: string;
}) {
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/30">
      <button type="button" className="flex-1 cursor-default" aria-label="Close" onClick={onClose} />
      <div
        className={`flex h-full w-full ${widthClass} flex-col bg-[var(--crm-raised)] shadow-xl`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="crm-drawer-title"
      >
        <header className="border-b border-[var(--crm-line)] px-5 py-4">
          <h2 id="crm-drawer-title" className="text-lg font-semibold text-[var(--crm-ink)]">
            {title}
          </h2>
          {description ? (
            <p className="mt-1 text-sm text-[var(--crm-ink-muted)]">{description}</p>
          ) : null}
        </header>
        <div className="flex flex-1 flex-col overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>
  );
}