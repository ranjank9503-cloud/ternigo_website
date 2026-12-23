"use client";

import { captureAttributionFromUrl } from "@/lib/attribution";
import { useEffect } from "react";

/** Records first-touch UTM / landing page for the session (no UI). */
export default function AttributionCapture() {
  useEffect(() => {
    captureAttributionFromUrl();
  }, []);
  return null;
}
