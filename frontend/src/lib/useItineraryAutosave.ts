"use client";

import { useEffect, useRef, useState } from "react";

export type AutosaveStatus = "idle" | "pending" | "saving" | "saved" | "error";

type Options = {
  enabled: boolean;
  isDirty: boolean;
  delayMs?: number;
  onAutosave: () => Promise<void>;
};

export function useItineraryAutosave({
  enabled,
  isDirty,
  delayMs = 2500,
  onAutosave,
}: Options) {
  const [status, setStatus] = useState<AutosaveStatus>("idle");
  const inFlightRef = useRef(false);
  const onAutosaveRef = useRef(onAutosave);
  onAutosaveRef.current = onAutosave;

  useEffect(() => {
    if (!enabled || !isDirty) {
      setStatus((prev) => (prev === "saving" ? prev : "idle"));
      return;
    }

    setStatus("pending");
    const timer = window.setTimeout(() => {
      if (inFlightRef.current) return;
      inFlightRef.current = true;
      setStatus("saving");
      onAutosaveRef
        .current()
        .then(() => setStatus("saved"))
        .catch(() => setStatus("error"))
        .finally(() => {
          inFlightRef.current = false;
        });
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [enabled, isDirty, delayMs]);

  useEffect(() => {
    if (!isDirty && status === "saved") {
      const t = window.setTimeout(() => setStatus("idle"), 2000);
      return () => window.clearTimeout(t);
    }
  }, [isDirty, status]);

  return { autosaveStatus: status };
}
