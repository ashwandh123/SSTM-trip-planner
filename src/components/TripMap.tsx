"use client";

import { useEffect, useMemo, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

export interface MapStop {
  name: string;
  lat: number;
  lng: number;
  subtitle?: string;
  badge?: string;
}

interface TripMapProps {
  title: string;
  stops: MapStop[];
  center?: { lat: number; lng: number };
  showRouteLine?: boolean;
}

function createNumberedIcon(label: string) {
  return L.divIcon({
    className: "yatra-map-pin-wrapper",
    html: `<div style="
      display:flex;
      align-items:center;
      justify-content:center;
      width:28px;
      height:28px;
      border-radius:9999px;
      background:#c85a32;
      color:#ffffff;
      font-weight:700;
      font-size:11px;
      border:2.5px solid #ffffff;
      box-shadow:0 2px 6px rgba(15,23,42,0.3);
    ">${label}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14],
  });
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export default function TripMap({
  title,
  stops,
  center,
  showRouteLine = true,
}: TripMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  // Build a stable list of valid stops so parent re-renders don't recreate the map.
  const validStops = useMemo(
    () =>
      stops.filter(
        (s) =>
          typeof s.lat === "number" &&
          typeof s.lng === "number" &&
          Number.isFinite(s.lat) &&
          Number.isFinite(s.lng)
      ),
    [stops]
  );

  // Stable string key representing the actual coordinates/labels being shown.
  const stopsKey = useMemo(
    () =>
      validStops
        .map((s) => `${s.name}|${s.lat}|${s.lng}|${s.badge || ""}`)
        .join(";"),
    [validStops]
  );

  const centerLat = center?.lat;
  const centerLng = center?.lng;

  // Effect 1: Initialize the Leaflet map ONCE per mount and clean it up safely on unmount.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // Reset any leftover Leaflet ID during Next.js dev Fast Refresh / Strict Mode.
    const containerWithId = container as HTMLDivElement & {
      _leaflet_id?: number;
    };
    if (containerWithId._leaflet_id) {
      delete containerWithId._leaflet_id;
    }

    const map = L.map(container, {
      center: [22.9734, 78.6569],
      zoom: 5,
      scrollWheelZoom: false,
      zoomAnimation: false,
      fadeAnimation: false,
      markerZoomAnimation: false,
    });

    // Free OpenStreetMap tiles with required attribution.
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
      maxZoom: 18,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);

    mapRef.current = map;
    layerGroupRef.current = group;

    let disposed = false;
    const resizeObserver = new ResizeObserver(() => {
      if (disposed || !mapRef.current) return;
      try {
        if (mapRef.current.getContainer()?.isConnected) {
          mapRef.current.invalidateSize({ animate: false });
        }
      } catch {
        // Ignore resize callbacks firing during unmount teardown.
      }
    });
    resizeObserver.observe(container);

    return () => {
      disposed = true;
      resizeObserver.disconnect();
      map.stop();
      layerGroupRef.current = null;
      mapRef.current = null;
      try {
        map.remove();
      } catch {
        // Ignore if already detached during Strict Mode double cleanup.
      }
    };
  }, []);

  // Effect 2: Update markers, dashed route line, and view bounds whenever stops change.
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    const latLngs: [number, number][] = [];

    validStops.forEach((stop, index) => {
      const point: [number, number] = [stop.lat, stop.lng];
      latLngs.push(point);

      const label = stop.badge || String(index + 1);
      const marker = L.marker(point, { icon: createNumberedIcon(label) }).addTo(
        group
      );

      const safeName = escapeHtml(stop.name);
      const safeSub = stop.subtitle
        ? `<div style="margin-top:2px;font-size:11px;color:#57534e;">${escapeHtml(
            stop.subtitle
          )}</div>`
        : "";
      const osmUrl = `https://www.openstreetmap.org/?mlat=${stop.lat}&mlon=${stop.lng}#map=15/${stop.lat}/${stop.lng}`;

      marker.bindPopup(
        `<div style="font-family:system-ui,sans-serif;min-width:140px;">
          <div style="font-weight:700;font-size:12px;color:#1c1917;">${safeName}</div>
          ${safeSub}
          <a href="${osmUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;margin-top:5px;font-size:11px;font-weight:600;color:#b54d27;text-decoration:none;">Open on OSM →</a>
        </div>`
      );
    });

    if (showRouteLine && latLngs.length >= 2) {
      L.polyline(latLngs, {
        color: "#1b4d4d",
        weight: 2.5,
        opacity: 0.75,
        dashArray: "6 6",
      }).addTo(group);
    }

    try {
      map.stop();
      if (latLngs.length >= 2) {
        map.fitBounds(L.latLngBounds(latLngs), {
          padding: [34, 34],
          maxZoom: 14,
          animate: false,
        });
      } else if (latLngs.length === 1) {
        map.setView(latLngs[0], 13, { animate: false });
      } else if (
        typeof centerLat === "number" &&
        typeof centerLng === "number"
      ) {
        map.setView([centerLat, centerLng], 11, { animate: false });
      }
      map.invalidateSize({ animate: false });
    } catch {
      // Safe guard if container is temporarily hidden on a mobile tab.
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stopsKey, centerLat, centerLng, showRouteLine]);

  return (
    <section className="overflow-hidden rounded-2xl border border-[#c7cfc6] bg-[#f2efe8] shadow-xs">
      <div className="flex items-center justify-between border-b border-[#cfd6ce] px-4 py-2.5">
        <h3 className="text-sm font-semibold text-[#182825]">{title}</h3>
        <span className="rounded-full bg-[#e3e9e4] px-2.5 py-0.5 text-[10px] font-semibold text-[#3a524c]">
          {validStops.length} {validStops.length === 1 ? "pin" : "pins"}
        </span>
      </div>

      <div
        ref={containerRef}
        className="h-64 w-full bg-[#e3e9e4] z-0"
        aria-label={`Interactive OpenStreetMap showing ${title}`}
      />

      <div className="border-t border-[#cfd6ce] bg-[#e7e2d7] px-3 py-1.5 text-[10px] text-[#576d67]">
        Map data &copy;{" "}
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-[#c85a32] underline"
        >
          OpenStreetMap contributors
        </a>{" "}
        • Rendered with Leaflet (free, no API key).
      </div>
    </section>
  );
}
