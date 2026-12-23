"use client";

import { useEffect, useMemo, useRef } from "react";
import type { PlannerCandidate } from "@/lib/plannerApi";

type Props = {
  candidates: PlannerCandidate[];
  highlightedPackageSlug?: string;
  onSelectPackage?: (slug: string) => void;
};

const DEFAULT_CENTER = { lat: 15, lng: 80 };
const DEFAULT_ZOOM = 3;

export default function PlannerMap({ candidates, highlightedPackageSlug, onSelectPackage }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const markersRef = useRef<import("leaflet").LayerGroup | null>(null);
  const pins = useMemo(
    () => candidates.filter((c) => c.mapPin?.lat != null && c.mapPin?.lng != null),
    [candidates],
  );

  useEffect(() => {
    let cancelled = false;

    async function render() {
      const L = await import("leaflet");

      if (cancelled || !containerRef.current) return;

      if (!mapRef.current) {
        mapRef.current = L.map(containerRef.current, { zoomControl: true }).setView(
          [DEFAULT_CENTER.lat, DEFAULT_CENTER.lng],
          DEFAULT_ZOOM,
        );
        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution: '&copy; OpenStreetMap',
          maxZoom: 18,
        }).addTo(mapRef.current);
        markersRef.current = L.layerGroup().addTo(mapRef.current);
      }

      const map = mapRef.current;
      const markers = markersRef.current;
      if (!markers) return;
      markers.clearLayers();

      const bounds: [number, number][] = [];

      pins.forEach((c) => {
        const { lat, lng } = c.mapPin!;
        bounds.push([lat, lng]);
        const active = c.packageSlug === highlightedPackageSlug;
        const marker = L.circleMarker([lat, lng], {
          radius: active ? 12 : 8,
          color: active ? "#ff6b4a" : "#0f172a",
          fillColor: active ? "#ff6b4a" : "#0ea5e9",
          fillOpacity: 0.85,
          weight: 2,
        });
        marker.bindPopup(`<strong>${c.inquiryName ?? c.title}</strong>`);
        marker.on("click", () => onSelectPackage?.(c.packageSlug));
        marker.addTo(markers);
      });

      if (bounds.length === 1) {
        map.setView(bounds[0], pins[0].mapPin!.zoom ?? 6);
      } else if (bounds.length > 1) {
        map.fitBounds(bounds, { padding: [48, 48], maxZoom: 4 });
      }
      window.setTimeout(() => map.invalidateSize(), 100);
    }

    void render();

    return () => {
      cancelled = true;
    };
  }, [pins, highlightedPackageSlug, onSelectPackage]);

  useEffect(() => {
    return () => {
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  return (
    <div className="relative h-full min-h-[320px] w-full bg-slate-200 lg:min-h-0">
      <div ref={containerRef} className="absolute inset-0 z-0 h-full w-full" />
      {pins.length === 0 ? (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-slate-900/25 p-6 text-center text-sm font-medium text-white">
          Destinations appear here as we narrow your trip
        </div>
      ) : null}
    </div>
  );
}
