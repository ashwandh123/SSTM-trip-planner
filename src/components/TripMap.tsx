"use client";

import { useEffect, useMemo, useRef, useState } from "react";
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

type NearbyCategory =
  | "railway"
  | "bus"
  | "atm"
  | "pharmacy"
  | "fuel"
  | "veg";

interface NearbyPOI {
  id: number;
  name: string;
  lat: number;
  lng: number;
  category: NearbyCategory;
}

const NEARBY_FILTERS: Array<{
  id: NearbyCategory;
  label: string;
  color: string;
  short: string;
  buildQuery: (lat: number, lng: number) => string;
}> = [
  {
    id: "railway",
    label: "Railway",
    color: "#1b4d4d",
    short: "R",
    buildQuery: (lat, lng) =>
      `node["railway"="station"](around:6000,${lat},${lng});`,
  },
  {
    id: "bus",
    label: "Bus Stand",
    color: "#2f6f8f",
    short: "B",
    buildQuery: (lat, lng) =>
      `node["amenity"="bus_station"](around:5000,${lat},${lng});`,
  },
  {
    id: "atm",
    label: "ATM",
    color: "#5f4b8b",
    short: "₹",
    buildQuery: (lat, lng) =>
      `node["amenity"="atm"](around:3000,${lat},${lng});`,
  },
  {
    id: "pharmacy",
    label: "Pharmacy",
    color: "#2e7d32",
    short: "+",
    buildQuery: (lat, lng) =>
      `node["amenity"="pharmacy"](around:3000,${lat},${lng});`,
  },
  {
    id: "fuel",
    label: "Petrol",
    color: "#b45309",
    short: "P",
    buildQuery: (lat, lng) =>
      `node["amenity"="fuel"](around:4000,${lat},${lng});`,
  },
  {
    id: "veg",
    label: "Veg Food",
    color: "#15803d",
    short: "V",
    buildQuery: (lat, lng) =>
      `node["amenity"="restaurant"]["diet:vegetarian"="only"](around:3500,${lat},${lng});node["amenity"="restaurant"]["diet:vegetarian"="yes"](around:3000,${lat},${lng});`,
  },
];

// In-memory cache so toggling chips doesn't hit the public Overpass API repeatedly.
const overpassCache = new Map<string, NearbyPOI[]>();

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

function createNearbyIcon(short: string, color: string) {
  return L.divIcon({
    className: "yatra-nearby-pin-wrapper",
    html: `<div style="
      display:flex;
      align-items:center;
      justify-content:center;
      width:22px;
      height:22px;
      border-radius:9999px;
      background:${color};
      color:#ffffff;
      font-weight:700;
      font-size:10px;
      border:2px solid #ffffff;
      box-shadow:0 2px 5px rgba(15,23,42,0.28);
    ">${short}</div>`,
    iconSize: [22, 22],
    iconAnchor: [11, 11],
    popupAnchor: [0, -11],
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
  const nearbyLayerGroupRef = useRef<L.LayerGroup | null>(null);

  const [activeNearby, setActiveNearby] = useState<NearbyCategory | null>(null);
  const [nearbyPois, setNearbyPois] = useState<NearbyPOI[]>([]);
  const [nearbyLoading, setNearbyLoading] = useState(false);
  const [nearbyStatus, setNearbyStatus] = useState<string | null>(null);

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

  const anchorPoint = useMemo(() => {
    if (validStops.length > 0) {
      return { lat: validStops[0].lat, lng: validStops[0].lng };
    }
    if (typeof centerLat === "number" && typeof centerLng === "number") {
      return { lat: centerLat, lng: centerLng };
    }
    return null;
  }, [validStops, centerLat, centerLng]);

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
    const nearbyGroup = L.layerGroup().addTo(map);

    mapRef.current = map;
    layerGroupRef.current = group;
    nearbyLayerGroupRef.current = nearbyGroup;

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
      nearbyLayerGroupRef.current = null;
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

  // Effect 3: Render Overpass nearby essentials markers on their own layer.
  useEffect(() => {
    const map = mapRef.current;
    const nearbyGroup = nearbyLayerGroupRef.current;
    if (!map || !nearbyGroup) return;

    nearbyGroup.clearLayers();
    if (!activeNearby || nearbyPois.length === 0) return;

    const meta = NEARBY_FILTERS.find((f) => f.id === activeNearby);
    if (!meta) return;

    const points: [number, number][] = validStops.map((s) => [s.lat, s.lng]);

    nearbyPois.forEach((poi) => {
      const point: [number, number] = [poi.lat, poi.lng];
      points.push(point);

      const marker = L.marker(point, {
        icon: createNearbyIcon(meta.short, meta.color),
      }).addTo(nearbyGroup);

      const osmUrl = `https://www.openstreetmap.org/?mlat=${poi.lat}&mlon=${poi.lng}#map=16/${poi.lat}/${poi.lng}`;
      marker.bindPopup(
        `<div style="font-family:system-ui,sans-serif;min-width:130px;">
          <div style="font-size:10px;font-weight:700;text-transform:uppercase;color:${meta.color};">${escapeHtml(meta.label)}</div>
          <div style="font-weight:700;font-size:12px;color:#1c1917;margin-top:1px;">${escapeHtml(poi.name)}</div>
          <a href="${osmUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;margin-top:4px;font-size:11px;font-weight:600;color:#b54d27;text-decoration:none;">Open on OSM →</a>
        </div>`
      );
    });

    if (points.length >= 2) {
      try {
        map.fitBounds(L.latLngBounds(points), {
          padding: [34, 34],
          maxZoom: 14,
          animate: false,
        });
      } catch {
        // Ignore fitBounds errors while hidden
      }
    }
  }, [activeNearby, nearbyPois, validStops]);

  async function toggleNearby(cat: NearbyCategory) {
    if (activeNearby === cat) {
      setActiveNearby(null);
      setNearbyPois([]);
      setNearbyStatus(null);
      return;
    }
    if (!anchorPoint) return;

    setActiveNearby(cat);
    setNearbyStatus(null);

    const cacheKey = `${cat}:${anchorPoint.lat.toFixed(2)}:${anchorPoint.lng.toFixed(2)}`;
    const cached = overpassCache.get(cacheKey);
    if (cached) {
      setNearbyPois(cached);
      setNearbyStatus(
        cached.length > 0
          ? `Showing ${cached.length} nearby spots (cached)`
          : "No mapped spots found nearby."
      );
      return;
    }

    const filter = NEARBY_FILTERS.find((f) => f.id === cat);
    if (!filter) return;

    setNearbyLoading(true);
    setNearbyPois([]);
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 14000);

    try {
      const query = `[out:json][timeout:12];(${filter.buildQuery(
        anchorPoint.lat,
        anchorPoint.lng
      )});out body 15;`;

      const res = await fetch("https://overpass-api.de/api/interpreter", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: `data=${encodeURIComponent(query)}`,
        signal: controller.signal,
      });

      if (!res.ok) {
        setNearbyStatus("OpenStreetMap Overpass is busy right now — try again in a moment.");
        return;
      }

      const data = (await res.json()) as {
        elements?: Array<{
          id: number;
          lat?: number;
          lon?: number;
          tags?: Record<string, string>;
        }>;
      };

      const pois: NearbyPOI[] = (data.elements || [])
        .filter(
          (el) =>
            typeof el.lat === "number" &&
            typeof el.lon === "number" &&
            Number.isFinite(el.lat) &&
            Number.isFinite(el.lon)
        )
        .slice(0, 15)
        .map((el) => ({
          id: el.id,
          name:
            el.tags?.name ||
            el.tags?.operator ||
            el.tags?.brand ||
            filter.label,
          lat: el.lat as number,
          lng: el.lon as number,
          category: cat,
        }));

      overpassCache.set(cacheKey, pois);
      setNearbyPois(pois);
      setNearbyStatus(
        pois.length > 0
          ? `Found ${pois.length} nearby ${filter.label.toLowerCase()} ${
              pois.length === 1 ? "spot" : "spots"
            }`
          : `No ${filter.label.toLowerCase()} spots mapped nearby on OSM.`
      );
    } catch {
      setNearbyStatus("Could not load nearby spots (Overpass timeout/offline).");
    } finally {
      window.clearTimeout(timer);
      setNearbyLoading(false);
    }
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-[#c7cfc6] bg-[#f2efe8] shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#cfd6ce] px-4 py-2.5">
        <h3 className="text-sm font-semibold text-[#182825]">{title}</h3>
        <span className="rounded-full bg-[#e3e9e4] px-2.5 py-0.5 text-[10px] font-semibold text-[#3a524c]">
          {validStops.length} {validStops.length === 1 ? "pin" : "pins"}
          {nearbyPois.length > 0 && ` + ${nearbyPois.length} nearby`}
        </span>
      </div>

      {/* Free Overpass API Nearby Essentials Toggle Chips */}
      {anchorPoint && (
        <div className="no-print border-b border-[#d5dbd3] bg-[#eae5db] px-3 py-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[10px] font-bold uppercase tracking-wide text-[#576d67]">
              Nearby:
            </span>
            {NEARBY_FILTERS.map((f) => {
              const active = activeNearby === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  disabled={nearbyLoading && !active}
                  onClick={() => void toggleNearby(f.id)}
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition disabled:opacity-50 ${
                    active
                      ? "border-transparent text-white shadow-xs"
                      : "border-[#c7cfc6] bg-[#f2efe8] text-[#3a524c] hover:border-[#1b4d4d]"
                  }`}
                  style={active ? { backgroundColor: f.color } : undefined}
                >
                  <span
                    className="inline-block h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: active ? "#ffffff" : f.color }}
                    aria-hidden="true"
                  />
                  {f.label}
                </button>
              );
            })}
          </div>
          {(nearbyLoading || nearbyStatus) && (
            <p className="mt-1 text-[10px] text-[#576d67]">
              {nearbyLoading ? "Searching OpenStreetMap nearby..." : nearbyStatus}
            </p>
          )}
        </div>
      )}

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
        &amp; Overpass API • Rendered with Leaflet (free, no API key).
      </div>
    </section>
  );
}
