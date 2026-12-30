"use client";

import { useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  BedDouble,
  Bookmark,
  BookmarkCheck,
  Calendar,
  Car,
  Check,
  Clock,
  Copy,
  ExternalLink,
  IndianRupee,
  Info,
  MapPin,
  Pencil,
  Plus,
  Printer,
  SlidersHorizontal,
  Ticket,
  TrainFront,
  Trash2,
  Users,
  Utensils,
  X,
} from "lucide-react";
import type { ItinerarySpot, TripItinerary } from "@/lib/types";
import {
  buildExactMapUrl,
  buildIrctcUrl,
  buildItineraryShareText,
  buildPriceCheckUrl,
  buildRedbusUrl,
} from "@/lib/itinerary";
import { geocodeIndianCity } from "@/lib/weather";
import { GENERAL_IRCTC_FARE_BANDS } from "@/lib/fares";
import TripMapLoader from "./TripMapLoader";
import type { MapStop } from "./TripMap";
import WeatherCard from "./WeatherCard";
import AiDiscoverSection from "./AiDiscoverSection";
import PackingChecklistCard from "./PackingChecklistCard";
import TripVaultCard from "./TripVaultCard";

interface ItineraryCardProps {
  apiBaseUrl: string;
  itinerary: TripItinerary;
  userEmail?: string | null;
  isSaved?: boolean;
  onSaveTrip?: () => void;
  onAdjustPlan?: (prompt: string) => void;
  onUpdateItinerary?: (next: TripItinerary) => void;
  onBrowseDestination?: () => void;
}

const ADJUST_CHIPS = [
  {
    label: "Make it cheaper",
    prompt:
      "Adjust this itinerary to be much more budget-friendly with cheaper stays, train/bus options, and lower food/local travel costs. Return the updated full itinerary JSON.",
  },
  {
    label: "Rainy-day backup",
    prompt:
      "Update this itinerary with rainy-day indoor alternatives (museums, cafés, covered heritage spots) in case of rain. Return the updated full itinerary JSON.",
  },
  {
    label: "Veg-only food",
    prompt:
      "Update all restaurant and food tips in this itinerary to strictly vegetarian restaurants and dishes. Return the updated full itinerary JSON.",
  },
  {
    label: "More chill pace",
    prompt:
      "Slow down this itinerary for a relaxed, unhurried pace with fewer morning rushes and cozy sunset/café breaks. Return the updated full itinerary JSON.",
  },
];

function tierBadgeClass(tier: string): string {
  const t = tier.toLowerCase();
  if (t.includes("budget")) {
    return "bg-emerald-100 text-emerald-800 border-emerald-300";
  }
  if (t.includes("mid")) {
    return "bg-[#d6e6e1] text-[#1b4d4d] border-[#9ab5ad]";
  }
  return "bg-[#e3e9e4] text-[#3a524c] border-[#aeb9ae]";
}

export default function ItineraryCard({
  apiBaseUrl,
  itinerary,
  userEmail,
  isSaved = false,
  onSaveTrip,
  onAdjustPlan,
  onUpdateItinerary,
  onBrowseDestination,
}: ItineraryCardProps) {
  const [copiedPlan, setCopiedPlan] = useState(false);
  const [editingStop, setEditingStop] = useState<{
    dayIdx: number;
    spotIdx: number;
  } | null>(null);
  const [editDraft, setEditDraft] = useState<ItinerarySpot>({ name: "" });
  const [addingDayIdx, setAddingDayIdx] = useState<number | null>(null);
  const [newStopDraft, setNewStopDraft] = useState<ItinerarySpot>({
    timeSlot: "",
    name: "",
    approxCostINR: "",
    note: "",
  });

  function updateDaySpots(
    dayIdx: number,
    updater: (spots: ItinerarySpot[]) => ItinerarySpot[]
  ) {
    if (!onUpdateItinerary) return;
    const nextDays = itinerary.days.map((d, idx) =>
      idx === dayIdx ? { ...d, spots: updater([...d.spots]) } : d
    );
    onUpdateItinerary({ ...itinerary, days: nextDays });
  }

  function handleMoveSpot(dayIdx: number, spotIdx: number, dir: -1 | 1) {
    updateDaySpots(dayIdx, (spots) => {
      const target = spotIdx + dir;
      if (target < 0 || target >= spots.length) return spots;
      const copy = [...spots];
      const [moved] = copy.splice(spotIdx, 1);
      copy.splice(target, 0, moved);
      return copy;
    });
  }

  function handleDeleteSpot(dayIdx: number, spotIdx: number) {
    if (editingStop?.dayIdx === dayIdx && editingStop.spotIdx === spotIdx) {
      setEditingStop(null);
    }
    updateDaySpots(dayIdx, (spots) => spots.filter((_, i) => i !== spotIdx));
  }

  function startEditSpot(dayIdx: number, spotIdx: number, spot: ItinerarySpot) {
    setEditingStop({ dayIdx, spotIdx });
    setEditDraft({
      timeSlot: spot.timeSlot || "",
      name: spot.name || "",
      approxCostINR: spot.approxCostINR || "",
      note: spot.note || "",
      lat: spot.lat,
      lng: spot.lng,
    });
  }

  function saveEditSpot() {
    if (!editingStop || !editDraft.name.trim()) return;
    const { dayIdx, spotIdx } = editingStop;
    updateDaySpots(dayIdx, (spots) =>
      spots.map((sp, i) =>
        i === spotIdx
          ? {
              ...sp,
              name: editDraft.name.trim(),
              timeSlot: editDraft.timeSlot?.trim() || undefined,
              approxCostINR: editDraft.approxCostINR?.trim() || undefined,
              note: editDraft.note?.trim() || undefined,
            }
          : sp
      )
    );
    setEditingStop(null);
  }

  function handleAddStop(dayIdx: number) {
    const cleanName = newStopDraft.name.trim();
    if (!cleanName) return;
    updateDaySpots(dayIdx, (spots) => [
      ...spots,
      {
        name: cleanName,
        timeSlot: newStopDraft.timeSlot?.trim() || undefined,
        approxCostINR: newStopDraft.approxCostINR?.trim() || undefined,
        note: newStopDraft.note?.trim() || undefined,
      },
    ]);
    setNewStopDraft({ timeSlot: "", name: "", approxCostINR: "", note: "" });
    setAddingDayIdx(null);
  }

  async function handleCopyPlan() {
    try {
      await navigator.clipboard.writeText(buildItineraryShareText(itinerary));
      setCopiedPlan(true);
      window.setTimeout(() => setCopiedPlan(false), 1800);
    } catch {
      // Clipboard may be blocked in restricted contexts.
    }
  }
  const breakdownItems = [
    {
      label: "Intercity Travel",
      value: itinerary.costBreakdown?.intercityTravel,
      icon: TrainFront,
    },
    {
      label: "Stays",
      value: itinerary.costBreakdown?.stays,
      icon: BedDouble,
    },
    {
      label: "Food",
      value: itinerary.costBreakdown?.food,
      icon: Utensils,
    },
    {
      label: "Local Travel",
      value: itinerary.costBreakdown?.localTransport,
      icon: Car,
    },
    {
      label: "Activities",
      value: itinerary.costBreakdown?.activities,
      icon: Ticket,
    },
  ].filter((item) => Boolean(item.value));

  const mapStops: MapStop[] = itinerary.days.flatMap((day) =>
    day.spots
      .filter(
        (s): s is typeof s & { lat: number; lng: number } =>
          typeof s.lat === "number" &&
          typeof s.lng === "number" &&
          Number.isFinite(s.lat) &&
          Number.isFinite(s.lng)
      )
      .map((s) => ({
        name: s.name,
        lat: s.lat,
        lng: s.lng,
        subtitle: `Day ${day.day}${s.approxCostINR ? ` • ${s.approxCostINR}` : ""}`,
        badge: `D${day.day}`,
      }))
  );

  const hasStopCoords = mapStops.length > 0;
  const weatherPointFromStops = hasStopCoords
    ? { lat: mapStops[0].lat, lng: mapStops[0].lng }
    : null;

  const [geocodedPoint, setGeocodedPoint] = useState<{
    lat: number;
    lng: number;
  } | null>(null);

  useEffect(() => {
    if (hasStopCoords) {
      return;
    }
    const controller = new AbortController();
    let active = true;
    void geocodeIndianCity(itinerary.destination, controller.signal)
      .then((point) => {
        if (active) setGeocodedPoint(point);
      })
      .catch(() => {
        // Ignore geocoding lookup errors quietly.
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [itinerary.destination, hasStopCoords]);

  const [stayFilter, setStayFilter] = useState<
    "all" | "budget" | "mid" | "comfort"
  >("all");

  const filteredStays = itinerary.stays.filter((stay) => {
    if (stayFilter === "all") return true;
    const t = stay.tier.toLowerCase();
    if (stayFilter === "budget") return t.includes("budget");
    if (stayFilter === "mid") return t.includes("mid");
    return t.includes("comfort") || t.includes("lux");
  });

  const fareRows =
    itinerary.travelFares && itinerary.travelFares.length > 0
      ? itinerary.travelFares
      : GENERAL_IRCTC_FARE_BANDS;

  const weatherPoint = weatherPointFromStops || geocodedPoint;

  return (
    <div className="print-itinerary-root space-y-4">
      {/* Header Card */}
      <div className="rounded-2xl border border-[#2e6963] bg-gradient-to-br from-[#143737] via-[#1c4b4b] to-[#28635e] p-5 text-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-medium text-[#f4f1ea]">
            {itinerary.fromSampleData
              ? "Verified Places & Sample Estimates"
              : "AI Rough Estimate"}
          </span>
          <div className="no-print flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopyPlan()}
              className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold text-white transition hover:bg-white/25"
            >
              {copiedPlan ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                  Copied!
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  WhatsApp
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold text-white transition hover:bg-white/25"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              Print / PDF
            </button>
            {onSaveTrip && (
              <button
                type="button"
                onClick={onSaveTrip}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                  isSaved
                    ? "bg-emerald-400/25 text-emerald-100"
                    : "bg-[#c85a32] text-white hover:bg-[#b54d27]"
                }`}
              >
                {isSaved ? (
                  <>
                    <BookmarkCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Saved
                  </>
                ) : (
                  <>
                    <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                    Save Trip
                  </>
                )}
              </button>
            )}
            {onBrowseDestination && (
              <button
                type="button"
                onClick={onBrowseDestination}
                className="text-[11px] font-medium text-[#ffd8c7] hover:text-white hover:underline"
              >
                Browse all places
              </button>
            )}
          </div>
        </div>

        <h2 className="mt-2.5 text-xl font-bold leading-snug tracking-tight">
          {itinerary.title}
        </h2>
        {itinerary.summary && (
          <p className="mt-1 text-xs leading-relaxed text-[#e1efea]">
            {itinerary.summary}
          </p>
        )}

        <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-[#f2f7f5]">
          {itinerary.daysCount && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1">
              <Calendar className="h-3 w-3 text-[#f4b092]" aria-hidden="true" />
              {itinerary.daysCount} days
            </span>
          )}
          {itinerary.groupLabel && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1">
              <Users className="h-3 w-3 text-[#f4b092]" aria-hidden="true" />
              {itinerary.groupLabel}
            </span>
          )}
          {itinerary.travelWhen && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1">
              <MapPin className="h-3 w-3 text-[#f4b092]" aria-hidden="true" />
              {itinerary.travelWhen}
            </span>
          )}
        </div>

        {itinerary.totalApproxINR && (
          <div className="mt-4 inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/15 px-3.5 py-2 text-white">
            <IndianRupee
              className="h-4 w-4 text-[#f4b092]"
              aria-hidden="true"
            />
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wide text-[#cfe3dd]">
                Total Estimated Budget
              </div>
              <div className="text-sm font-bold text-white">
                {itinerary.totalApproxINR}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* One-Click Adjust Plan Chips */}
      {onAdjustPlan && (
        <section className="no-print rounded-2xl border border-[#c7cfc6] bg-[#f2efe8] p-3.5 shadow-xs">
          <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[#475b56]">
            <SlidersHorizontal
              className="h-3.5 w-3.5 text-[#c85a32]"
              aria-hidden="true"
            />
            Quick Adjust This Plan
          </div>
          <div className="flex flex-wrap gap-1.5">
            {ADJUST_CHIPS.map((chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={() => onAdjustPlan(chip.prompt)}
                className="rounded-full border border-[#c7cfc6] bg-[#e7e2d7] px-3 py-1 text-xs font-semibold text-[#182825] transition hover:border-[#1b4d4d] hover:bg-[#1b4d4d] hover:text-white"
              >
                {chip.label}
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Cost Breakdown */}
      {breakdownItems.length > 0 && (
        <section className="rounded-2xl border border-[#c7cfc6] bg-[#f2efe8] p-4 shadow-xs">
          <h3 className="text-sm font-semibold text-[#182825]">
            Expense Breakdown (Estimates)
          </h3>
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            {breakdownItems.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className="rounded-xl border border-[#cfd6ce] bg-[#e7e2d7] p-3"
                >
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#576d67]">
                    <Icon
                      className="h-3.5 w-3.5 text-[#c85a32]"
                      aria-hidden="true"
                    />
                    {item.label}
                  </div>
                  <div className="mt-1 text-xs font-bold text-[#182825]">
                    {item.value}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <a
              href={buildIrctcUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg bg-[#1b4d4d] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#1b4d4d]"
            >
              Book / Check Live Fares (IRCTC)
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
            <a
              href={buildRedbusUrl(itinerary.destination)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-[#c7cfc6] bg-[#f2efe8] px-3 py-1.5 text-[11px] font-semibold text-[#3a524c] hover:border-[#1b4d4d]/60 hover:text-[#1b4d4d]"
            >
              Check Buses (RedBus)
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          </div>
        </section>
      )}

      {/* IRCTC Train & Bus Fare Estimates Table */}
      <section className="overflow-hidden rounded-2xl border border-[#c7cfc6] bg-[#f2efe8] shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#cfd6ce] px-4 py-3">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[#182825]">
            <TrainFront className="h-4 w-4 text-[#c85a32]" aria-hidden="true" />
            IRCTC Train &amp; Bus Fare Estimates
          </h3>
          <span className="rounded-full bg-[#e3e9e4] px-2 py-0.5 text-[10px] font-medium text-[#576d67]">
            Approx. bands
          </span>
        </div>

        <div className="divide-y divide-[#d8ddd6]">
          {fareRows.map((fare, idx) => (
            <div
              key={`${fare.mode}-${idx}`}
              className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs"
            >
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-[#182825]">{fare.mode}</div>
                {fare.note && (
                  <div className="text-[11px] text-[#576d67]">{fare.note}</div>
                )}
              </div>
              <div className="text-right">
                <div className="font-bold text-[#182825]">
                  {fare.approxPerPersonINR}
                </div>
                {fare.approxGroupINR && (
                  <div className="text-[10px] font-medium text-[#1b4d4d]">
                    {fare.approxGroupINR}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#cfd6ce] bg-[#e7e2d7] px-4 py-2 text-[10px] text-[#576d67]">
          <span>
            IRCTC has no free public live-fare API — always verify exact train
            fare &amp; seat availability on irctc.co.in.
          </span>
          <a
            href={buildIrctcUrl()}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-[#c85a32] hover:underline"
          >
            Open IRCTC →
          </a>
        </div>
      </section>

      {/* Recommended Stays */}
      {itinerary.stays.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[#182825]">
              <BedDouble className="h-4 w-4 text-[#c85a32]" aria-hidden="true" />
              Recommended Stays ({itinerary.stays.length})
            </h3>
            <div className="flex flex-wrap gap-1 rounded-lg border border-[#c7cfc6] bg-[#f2efe8] p-0.5">
              {(
                [
                  { id: "all", label: "All" },
                  { id: "budget", label: "Budget" },
                  { id: "mid", label: "Mid" },
                  { id: "comfort", label: "Comfort" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStayFilter(tab.id)}
                  className={`rounded-md px-2 py-0.5 text-[10px] font-semibold transition ${
                    stayFilter === tab.id
                      ? "bg-[#1b4d4d] text-white"
                      : "text-[#576d67] hover:bg-[#e3e9e4]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-3">
            {filteredStays.length === 0 ? (
              <div className="rounded-xl border border-[#c7cfc6] bg-[#f2efe8] p-4 text-center text-xs text-[#576d67]">
                No stays in this tier. Try selecting &ldquo;All&rdquo;.
              </div>
            ) : (
              filteredStays.map((stay, idx) => (
              <div
                key={`${stay.name}-${idx}`}
                className="rounded-xl border border-[#c7cfc6] bg-[#f2efe8] p-4 shadow-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${tierBadgeClass(
                          stay.tier
                        )}`}
                      >
                        {stay.tier}
                      </span>
                      {stay.area && (
                        <span className="text-[11px] font-medium text-[#576d67]">
                          {stay.area}
                        </span>
                      )}
                    </div>
                    <h4 className="mt-1.5 text-sm font-semibold text-[#182825]">
                      {stay.name}
                    </h4>
                  </div>

                  <div className="shrink-0 rounded-lg border border-[#a8bfb8] bg-[#d6e6e1] px-2.5 py-1.5 text-right">
                    <div className="text-xs font-bold text-[#1b4d4d]">
                      {stay.approxNightlyINR}
                    </div>
                    <div className="text-[10px] text-[#c85a32]">
                      approx. / night
                    </div>
                  </div>
                </div>

                {stay.groupEstimate && (
                  <div className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-100 px-2.5 py-1 text-[11px] font-semibold text-emerald-800">
                    <Users className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>{stay.groupEstimate}</span>
                  </div>
                )}

                {stay.address && (
                  <div className="mt-2.5 flex items-start gap-1.5 rounded-lg bg-[#e7e2d7] px-2.5 py-2 text-[11px] leading-snug text-[#3a524c]">
                    <MapPin
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#576d67]"
                      aria-hidden="true"
                    />
                    <span>{stay.address}</span>
                  </div>
                )}

                {stay.note && (
                  <p className="mt-2 text-xs leading-relaxed text-[#576d67]">
                    {stay.note}
                  </p>
                )}

                <div className="mt-3 flex flex-wrap gap-2">
                  <a
                    href={buildExactMapUrl(
                      stay.name,
                      stay.address || stay.area,
                      itinerary.destination
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#1b4d4d] px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-[#1b4d4d]"
                  >
                    <MapPin className="h-3 w-3" aria-hidden="true" />
                    Exact Location
                    <ExternalLink
                      className="h-3 w-3 opacity-80"
                      aria-hidden="true"
                    />
                  </a>
                  <a
                    href={buildPriceCheckUrl(stay.name, itinerary.destination)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#c7cfc6] bg-[#f2efe8] px-3 py-1.5 text-[11px] font-semibold text-[#3a524c] transition hover:border-[#1b4d4d]/60 hover:text-[#1b4d4d]"
                  >
                    Check Live Price
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </div>
              </div>
            ))
            )}
          </div>
        </section>
      )}

      {/* Live AI Discovery — Even More Stays & Hidden Gems */}
      <AiDiscoverSection
        key={`discover-${itinerary.destination}`}
        apiBaseUrl={apiBaseUrl}
        destination={itinerary.destination}
        excludeNames={[
          ...itinerary.stays.map((s) => s.name),
          ...itinerary.days.flatMap((d) => d.spots.map((sp) => sp.name)),
        ]}
      />

      {/* Live Weather (Open-Meteo) when coordinates are available */}
      {weatherPoint && (
        <WeatherCard
          cityName={itinerary.destination}
          lat={weatherPoint.lat}
          lng={weatherPoint.lng}
        />
      )}

      {/* Interactive Route Map (Leaflet + OpenStreetMap) */}
      {(mapStops.length > 0 || geocodedPoint) && (
        <TripMapLoader
          title={`${itinerary.destination} Itinerary Map`}
          center={geocodedPoint || undefined}
          stops={
            mapStops.length > 0
              ? mapStops
              : geocodedPoint
              ? [
                  {
                    name: itinerary.destination,
                    lat: geocodedPoint.lat,
                    lng: geocodedPoint.lng,
                    subtitle: "City center (Open-Meteo geocoding)",
                  },
                ]
              : []
          }
          showRouteLine={mapStops.length >= 2}
        />
      )}

      {/* Day-by-Day Timeline */}
      <section className="space-y-3">
        <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[#182825]">
          <Calendar className="h-4 w-4 text-[#c85a32]" aria-hidden="true" />
          Day-by-Day Itinerary
        </h3>

        <div className="space-y-3">
          {itinerary.days.map((day, dayIdx) => (
            <div
              key={day.day}
              className="rounded-2xl border border-[#c7cfc6] bg-[#f2efe8] p-4 shadow-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#1b4d4d] text-xs font-bold text-white">
                    {day.day}
                  </span>
                  <h4 className="text-sm font-semibold text-[#182825]">
                    Day {day.day}: {day.title}
                  </h4>
                </div>
                {day.approxDayCostINR && (
                  <span className="rounded-full border border-[#a8bfb8] bg-[#d6e6e1] px-2.5 py-0.5 text-[11px] font-semibold text-[#1b4d4d]">
                    {day.approxDayCostINR}
                  </span>
                )}
              </div>

              <ul className="mt-3 space-y-2.5 border-l-2 border-[#c7cfc6] pl-3.5">
                {day.spots.map((spot, idx) => {
                  const isEditingThis =
                    editingStop?.dayIdx === dayIdx &&
                    editingStop.spotIdx === idx;
                  return (
                    <li
                      key={`${day.day}-${spot.name}-${idx}`}
                      className="relative text-xs"
                    >
                      <span className="absolute -left-[19px] top-1.5 h-2 w-2 rounded-full bg-[#1b4d4d] ring-2 ring-[#f2efe8]" />

                      {isEditingThis ? (
                        <div className="no-print space-y-1.5 rounded-xl border border-[#1b4d4d] bg-[#e9e4d9] p-2.5">
                          <div className="grid gap-1.5 sm:grid-cols-3">
                            <input
                              type="text"
                              value={editDraft.timeSlot || ""}
                              onChange={(e) =>
                                setEditDraft((p) => ({
                                  ...p,
                                  timeSlot: e.target.value,
                                }))
                              }
                              placeholder="Time (e.g. 9:00 AM)"
                              className="h-8 rounded-lg border border-[#c7cfc6] bg-[#f7f5f0] px-2 text-[11px] text-[#182825] focus:border-[#1b4d4d] focus:outline-none"
                            />
                            <input
                              type="text"
                              value={editDraft.name}
                              onChange={(e) =>
                                setEditDraft((p) => ({
                                  ...p,
                                  name: e.target.value,
                                }))
                              }
                              placeholder="Place / café name"
                              className="h-8 rounded-lg border border-[#c7cfc6] bg-[#f7f5f0] px-2 text-[11px] font-medium text-[#182825] focus:border-[#1b4d4d] focus:outline-none"
                            />
                            <input
                              type="text"
                              value={editDraft.approxCostINR || ""}
                              onChange={(e) =>
                                setEditDraft((p) => ({
                                  ...p,
                                  approxCostINR: e.target.value,
                                }))
                              }
                              placeholder="Cost (e.g. ₹200 est.)"
                              className="h-8 rounded-lg border border-[#c7cfc6] bg-[#f7f5f0] px-2 text-[11px] text-[#182825] focus:border-[#1b4d4d] focus:outline-none"
                            />
                          </div>
                          <input
                            type="text"
                            value={editDraft.note || ""}
                            onChange={(e) =>
                              setEditDraft((p) => ({
                                ...p,
                                note: e.target.value,
                              }))
                            }
                            placeholder="Personal note..."
                            className="h-8 w-full rounded-lg border border-[#c7cfc6] bg-[#f7f5f0] px-2 text-[11px] text-[#182825] focus:border-[#1b4d4d] focus:outline-none"
                          />
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={saveEditSpot}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#1b4d4d] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#143b3b]"
                            >
                              <Check className="h-3 w-3" aria-hidden="true" />
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingStop(null)}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#c7cfc6] bg-[#f2efe8] px-2.5 py-1 text-[11px] font-semibold text-[#475b56] hover:bg-[#e3e9e4]"
                            >
                              <X className="h-3 w-3" aria-hidden="true" />
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {spot.timeSlot && (
                                <span className="inline-flex items-center gap-1 rounded bg-[#e3e9e4] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#576d67]">
                                  <Clock
                                    className="h-2.5 w-2.5"
                                    aria-hidden="true"
                                  />
                                  {spot.timeSlot}
                                </span>
                              )}
                              <span className="font-semibold text-[#182825]">
                                {spot.name}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              {spot.approxCostINR && (
                                <span className="text-[11px] font-medium text-[#576d67]">
                                  {spot.approxCostINR}
                                </span>
                              )}
                              {onUpdateItinerary && (
                                <span className="no-print inline-flex items-center gap-0.5 rounded-lg border border-[#d5dbd3] bg-[#e9e4d9] p-0.5">
                                  <button
                                    type="button"
                                    disabled={idx === 0}
                                    onClick={() =>
                                      handleMoveSpot(dayIdx, idx, -1)
                                    }
                                    aria-label={`Move ${spot.name} up`}
                                    className="rounded p-0.5 text-[#475b56] hover:bg-[#d6e6e1] disabled:opacity-30"
                                  >
                                    <ArrowUp
                                      className="h-3 w-3"
                                      aria-hidden="true"
                                    />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={idx === day.spots.length - 1}
                                    onClick={() =>
                                      handleMoveSpot(dayIdx, idx, 1)
                                    }
                                    aria-label={`Move ${spot.name} down`}
                                    className="rounded p-0.5 text-[#475b56] hover:bg-[#d6e6e1] disabled:opacity-30"
                                  >
                                    <ArrowDown
                                      className="h-3 w-3"
                                      aria-hidden="true"
                                    />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      startEditSpot(dayIdx, idx, spot)
                                    }
                                    aria-label={`Edit ${spot.name}`}
                                    className="rounded p-0.5 text-[#1b4d4d] hover:bg-[#d6e6e1]"
                                  >
                                    <Pencil
                                      className="h-3 w-3"
                                      aria-hidden="true"
                                    />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteSpot(dayIdx, idx)}
                                    aria-label={`Remove ${spot.name}`}
                                    className="rounded p-0.5 text-red-700 hover:bg-red-100"
                                  >
                                    <Trash2
                                      className="h-3 w-3"
                                      aria-hidden="true"
                                    />
                                  </button>
                                </span>
                              )}
                            </div>
                          </div>
                          {spot.note && (
                            <p className="mt-0.5 text-[11px] text-[#576d67]">
                              {spot.note}
                            </p>
                          )}
                        </>
                      )}
                    </li>
                  );
                })}
              </ul>

              {/* Add Custom Stop per Day */}
              {onUpdateItinerary && (
                <div className="no-print mt-3">
                  {addingDayIdx === dayIdx ? (
                    <div className="space-y-1.5 rounded-xl border border-[#a8bfb8] bg-[#e9e4d9] p-2.5">
                      <div className="grid gap-1.5 sm:grid-cols-3">
                        <input
                          type="text"
                          value={newStopDraft.timeSlot || ""}
                          onChange={(e) =>
                            setNewStopDraft((p) => ({
                              ...p,
                              timeSlot: e.target.value,
                            }))
                          }
                          placeholder="Time (e.g. 5:30 PM)"
                          className="h-8 rounded-lg border border-[#c7cfc6] bg-[#f7f5f0] px-2 text-[11px] text-[#182825] focus:border-[#1b4d4d] focus:outline-none"
                        />
                        <input
                          type="text"
                          value={newStopDraft.name}
                          onChange={(e) =>
                            setNewStopDraft((p) => ({
                              ...p,
                              name: e.target.value,
                            }))
                          }
                          placeholder="Add café, temple, viewpoint..."
                          className="h-8 rounded-lg border border-[#c7cfc6] bg-[#f7f5f0] px-2 text-[11px] text-[#182825] focus:border-[#1b4d4d] focus:outline-none"
                        />
                        <input
                          type="text"
                          value={newStopDraft.approxCostINR || ""}
                          onChange={(e) =>
                            setNewStopDraft((p) => ({
                              ...p,
                              approxCostINR: e.target.value,
                            }))
                          }
                          placeholder="Cost (optional)"
                          className="h-8 rounded-lg border border-[#c7cfc6] bg-[#f7f5f0] px-2 text-[11px] text-[#182825] focus:border-[#1b4d4d] focus:outline-none"
                        />
                      </div>
                      <input
                        type="text"
                        value={newStopDraft.note || ""}
                        onChange={(e) =>
                          setNewStopDraft((p) => ({
                            ...p,
                            note: e.target.value,
                          }))
                        }
                        placeholder="Short note (optional)..."
                        className="h-8 w-full rounded-lg border border-[#c7cfc6] bg-[#f7f5f0] px-2 text-[11px] text-[#182825] focus:border-[#1b4d4d] focus:outline-none"
                      />
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleAddStop(dayIdx)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#1b4d4d] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#c85a32]"
                        >
                          <Plus className="h-3 w-3" aria-hidden="true" />
                          Add Stop
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAddingDayIdx(null);
                            setNewStopDraft({
                              timeSlot: "",
                              name: "",
                              approxCostINR: "",
                              note: "",
                            });
                          }}
                          className="rounded-lg border border-[#c7cfc6] bg-[#f2efe8] px-2.5 py-1 text-[11px] font-semibold text-[#475b56]"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setAddingDayIdx(dayIdx)}
                      className="inline-flex items-center gap-1 rounded-lg border border-dashed border-[#a8bfb8] bg-[#e9e4d9]/60 px-2.5 py-1 text-[11px] font-semibold text-[#1b4d4d] transition hover:border-[#1b4d4d] hover:bg-[#d6e6e1]"
                    >
                      <Plus className="h-3 w-3" aria-hidden="true" />
                      Add custom stop to Day {day.day}
                    </button>
                  )}
                </div>
              )}

              {day.foodTip && (
                <div className="mt-3 flex items-start gap-2 rounded-xl bg-[#e7e2d7] px-3 py-2 text-[11px] text-[#3a524c]">
                  <Utensils
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#c85a32]"
                    aria-hidden="true"
                  />
                  <span>{day.foodTip}</span>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Pre-Trip Countdown & Private Local Booking Vault */}
      <TripVaultCard
        key={`vault-${userEmail || "guest"}-${itinerary.destination}`}
        vaultId={`trip_${itinerary.destination}`}
        label={itinerary.destination}
        userEmail={userEmail}
      />

      {/* Smart Packing Checklist & Temple/Local Tips */}
      <PackingChecklistCard
        key={`packing-${userEmail || "guest"}-${itinerary.destination}`}
        destination={itinerary.destination}
        daysCount={itinerary.daysCount || itinerary.days.length}
        userEmail={userEmail}
      />

      {/* Verify Reminder */}
      <div className="flex items-start gap-2 rounded-xl border border-[#c7cfc6] bg-[#f2efe8] px-3.5 py-2.5 text-xs text-[#576d67]">
        <Info
          className="mt-0.5 h-4 w-4 shrink-0 text-[#c85a32]"
          aria-hidden="true"
        />
        <span>{itinerary.verifyReminder}</span>
      </div>
    </div>
  );
}
