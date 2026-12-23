"use client";

import type { CatalogPlace, ItineraryTemplate } from "@/lib/adminApi";
import { useEffect } from "react";

export function itineraryBuilderSnapshot(
  place: CatalogPlace | null,
  template: ItineraryTemplate,
): string {
  return JSON.stringify({ place, template });
}

export function useBeforeUnloadWhenDirty(isDirty: boolean) {
  useEffect(() => {
    if (!isDirty) return;
    function onBeforeUnload(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = "";
    }
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [isDirty]);
}

/** Cmd/Ctrl+S submits the builder form via a hidden submit trigger. */
export function useItinerarySaveShortcut(formId: string, enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === "s") {
        e.preventDefault();
        const form = document.getElementById(formId);
        if (form instanceof HTMLFormElement) {
          form.requestSubmit();
        }
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [formId, enabled]);
}
