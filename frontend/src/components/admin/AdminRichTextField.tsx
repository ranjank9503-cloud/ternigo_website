"use client";

import AdminRichTextEditor from "@/components/admin/AdminRichTextEditor";
import { useEffect, useId, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

type Props = {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  label?: ReactNode;
  className?: string;
  compact?: boolean;
  minHeight?: number;
  modalTitle?: string;
  expandable?: boolean;
};

export default function AdminRichTextField({
  value,
  onChange,
  placeholder,
  label,
  className = "",
  compact = false,
  minHeight,
  modalTitle,
  expandable = true,
}: Props) {
  const titleId = useId();
  const [modalOpen, setModalOpen] = useState(false);
  const [draft, setDraft] = useState(value);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!modalOpen) setDraft(value);
  }, [value, modalOpen]);

  useEffect(() => {
    if (!modalOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setModalOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [modalOpen]);

  function openModal() {
    setDraft(value);
    setModalOpen(true);
  }

  function applyModal() {
    onChange(draft);
    setModalOpen(false);
  }

  const resolvedModalTitle =
    modalTitle ??
    (typeof label === "string" ? label : "Edit text");

  const labelRow =
    label || expandable ? (
      <div className="flex flex-wrap items-center justify-between gap-2">
        {label ? (
          <div className={compact ? "text-xs font-medium text-slate-500" : "text-sm"}>{label}</div>
        ) : (
          <span />
        )}
        {expandable ? (
          <button
            type="button"
            onClick={openModal}
            className="shrink-0 text-xs font-medium text-sky-800 hover:underline"
          >
            Expand in editor
          </button>
        ) : null}
      </div>
    ) : undefined;

  return (
    <>
      <AdminRichTextEditor
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        label={labelRow}
        className={className}
        compact={compact}
        minHeight={minHeight}
      />
      {modalOpen && mounted
        ? createPortal(
            <div
              className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-900/50 p-4"
              role="dialog"
              aria-modal="true"
              aria-labelledby={titleId}
              onMouseDown={(e) => {
                if (e.target === e.currentTarget) setModalOpen(false);
              }}
            >
              <div className="flex max-h-[min(90vh,48rem)] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl">
                <header className="shrink-0 border-b border-slate-100 px-5 py-4">
                  <h2 id={titleId} className="text-lg font-semibold text-ocean">
                    {resolvedModalTitle}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Use lists and headings for traveler-facing copy. Changes apply when you click Done.
                  </p>
                </header>
                <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
                  <AdminRichTextEditor
                    value={draft}
                    onChange={setDraft}
                    placeholder={placeholder}
                    minHeight={320}
                  />
                </div>
                <footer className="flex shrink-0 flex-wrap justify-end gap-3 border-t border-slate-100 px-5 py-4">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={applyModal}
                    className="rounded-lg bg-ocean px-4 py-2 text-sm font-semibold text-white hover:bg-ocean/90"
                  >
                    Done
                  </button>
                </footer>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}