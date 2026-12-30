"use client";

import {
  BedDouble,
  Bus,
  Calendar,
  Car,
  Clock,
  ExternalLink,
  Info,
  MapPin,
  Plane,
  Sparkles,
  TrainFront,
  Utensils,
} from "lucide-react";
import type { PlaceDetail, RecommendedStay } from "@/lib/types";
import {
  buildExactMapUrl,
  buildIrctcUrl,
  buildPriceCheckUrl,
  buildRedbusUrl,
} from "@/lib/itinerary";
import { GENERAL_IRCTC_FARE_BANDS } from "@/lib/fares";
import TripMapLoader from "./TripMapLoader";
import WeatherCard from "./WeatherCard";
import AiDiscoverSection from "./AiDiscoverSection";

interface DestinationCardProps {
  apiBaseUrl: string;
  place: PlaceDetail;
  onAskBuddy: (prompt: string) => void;
}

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

function StayTile({
  stay,
  cityName,
}: {
  stay: RecommendedStay;
  cityName: string;
}) {
  const exactLocationUrl = buildExactMapUrl(
    stay.name,
    stay.address || stay.area,
    cityName
  );

  return (
    <div className="rounded-xl border border-[#c7cfc6] bg-[#f2efe8] p-4 shadow-xs transition hover:border-[#aeb9ae]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${tierBadgeClass(
                stay.tier
              )}`}
            >
              {stay.tier}
            </span>
            <span className="text-[11px] font-medium text-[#576d67]">
              {stay.area}
            </span>
          </div>
          <h4 className="mt-1.5 text-sm font-semibold text-[#182825]">
            {stay.name}
          </h4>
        </div>

        <div className="shrink-0 rounded-lg border border-[#a8bfb8] bg-[#d6e6e1] px-2.5 py-1.5 text-right">
          <div className="text-xs font-bold text-[#1b4d4d]">
            {stay.approxNightlyINR}
          </div>
          <div className="text-[10px] text-[#c85a32]">approx. est.</div>
        </div>
      </div>

      {stay.address && (
        <div className="mt-2.5 flex items-start gap-1.5 rounded-lg bg-[#e7e2d7] px-2.5 py-2 text-[11px] leading-snug text-[#3a524c]">
          <MapPin
            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#576d67]"
            aria-hidden="true"
          />
          <span>{stay.address}</span>
        </div>
      )}

      <p className="mt-2 text-xs leading-relaxed text-[#576d67]">{stay.note}</p>

      <div className="mt-3 flex flex-wrap gap-2">
        <a
          href={exactLocationUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#1b4d4d] px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-[#1b4d4d]"
        >
          <MapPin className="h-3 w-3" aria-hidden="true" />
          Exact Location
          <ExternalLink className="h-3 w-3 opacity-80" aria-hidden="true" />
        </a>
        <a
          href={buildPriceCheckUrl(stay.name, cityName)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#c7cfc6] bg-[#f2efe8] px-3 py-1.5 text-[11px] font-semibold text-[#3a524c] transition hover:border-[#1b4d4d]/60 hover:text-[#1b4d4d]"
        >
          Check Live Price
          <ExternalLink className="h-3 w-3" aria-hidden="true" />
        </a>
      </div>
    </div>
  );
}

export default function DestinationCard({
  apiBaseUrl,
  place,
  onAskBuddy,
}: DestinationCardProps) {
  return (
    <div className="space-y-4">
      {/* Clean Modern Slate Hero Banner */}
      <div className="rounded-2xl border border-[#2e6963] bg-gradient-to-br from-[#143737] via-[#1c4b4b] to-[#28635e] p-5 text-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-medium text-[#f4f1ea]">
            <MapPin className="h-3 w-3" aria-hidden="true" />
            {place.state}, India
          </span>
          <span className="text-[11px] font-medium text-[#cfe3dd]">
            Real places &amp; verified addresses
          </span>
        </div>

        <h2 className="mt-2.5 text-2xl font-bold tracking-tight text-white">
          {place.name}
        </h2>
        <p className="mt-1 text-sm text-[#e1efea]">{place.tagline}</p>

        <div className="mt-3 flex flex-wrap gap-2 text-xs text-[#f2f7f5]">
          <span className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1">
            <Calendar className="h-3.5 w-3.5 text-[#1b4d4d]" aria-hidden="true" />
            Best: {place.bestMonths}
          </span>
          <span className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1">
            <Clock className="h-3.5 w-3.5 text-[#1b4d4d]" aria-hidden="true" />
            Ideal: {place.idealDays}
          </span>
        </div>

        <button
          type="button"
          onClick={() =>
            onAskBuddy(
              `Plan a ${place.idealDays.split("–")[0] || "3"}-day trip to ${
                place.name
              } with the verified stays, exact locations, travel expenses, and approximate INR total`
            )
          }
          className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#1b4d4d] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#b54d27] active:scale-[0.98]"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          Plan {place.name} trip with SSTM
        </button>
      </div>

      {/* Transparency Note */}
      <div className="flex items-start gap-2 rounded-xl border border-[#c7cfc6] bg-[#f2efe8] px-3.5 py-2.5 text-[11px] leading-relaxed text-[#576d67]">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#c85a32]" aria-hidden="true" />
        <span>
          <strong className="text-[#182825]">Honesty note:</strong> Attractions
          and stay names/addresses are real verified places. Nightly rates,
          ticket fees, and fares fluctuate daily (no paid live booking API is
          used), so all INR prices are realistic estimates — click{" "}
          <strong>Check Live Price</strong> to verify.
        </span>
      </div>

      {/* Recommended Stays with Exact Addresses */}
      <section className="space-y-2.5">
        <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[#182825]">
          <BedDouble className="h-4 w-4 text-[#c85a32]" aria-hidden="true" />
          Verified Starter Stays ({place.recommendedStays.length})
        </h3>
        <div className="grid gap-3">
          {place.recommendedStays.map((stay) => (
            <StayTile
              key={`${stay.tier}-${stay.name}`}
              stay={stay}
              cityName={place.name}
            />
          ))}
        </div>
      </section>

      {/* Live AI Discovery — Fresh Stays, Hidden Gems & Cafés beyond the sample list */}
      <AiDiscoverSection
        key={place.id}
        apiBaseUrl={apiBaseUrl}
        destination={place.name}
        excludeNames={[
          ...place.recommendedStays.map((s) => s.name),
          ...place.highlights.map((h) => h.name),
          ...place.foodAndCafes.map((f) => f.name),
        ]}
      />

      {/* Travel Expenses Breakdown */}
      {place.travelExpenses && (
        <section className="rounded-2xl border border-[#c7cfc6] bg-[#f2efe8] p-4 shadow-xs">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[#182825]">
            <TrainFront className="h-4 w-4 text-[#c85a32]" aria-hidden="true" />
            Estimated Travel &amp; Daily Expenses
          </h3>
          <div className="mt-3 space-y-2.5 text-xs">
            <div className="flex items-start gap-2.5 rounded-xl bg-[#e7e2d7] p-2.5">
              <TrainFront className="mt-0.5 h-4 w-4 shrink-0 text-[#576d67]" aria-hidden="true" />
              <div>
                <div className="font-semibold text-[#263c37]">Train</div>
                <div className="text-[#576d67]">
                  {place.travelExpenses.trainNote}
                </div>
              </div>
            </div>
            <div className="flex items-start gap-2.5 rounded-xl bg-[#e7e2d7] p-2.5">
              <Bus className="mt-0.5 h-4 w-4 shrink-0 text-[#576d67]" aria-hidden="true" />
              <div>
                <div className="font-semibold text-[#263c37]">Bus</div>
                <div className="text-[#576d67]">
                  {place.travelExpenses.busNote}
                </div>
              </div>
            </div>
            <div className="flex items-start gap-2.5 rounded-xl bg-[#e7e2d7] p-2.5">
              <Plane className="mt-0.5 h-4 w-4 shrink-0 text-[#576d67]" aria-hidden="true" />
              <div>
                <div className="font-semibold text-[#263c37]">Flight</div>
                <div className="text-[#576d67]">
                  {place.travelExpenses.flightNote}
                </div>
              </div>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="rounded-xl border border-[#c7cfc6] p-2.5">
                <div className="flex items-center gap-1.5 font-semibold text-[#263c37]">
                  <Car className="h-3.5 w-3.5 text-[#c85a32]" aria-hidden="true" />
                  Local Transport
                </div>
                <p className="mt-1 text-[11px] font-bold text-[#182825]">
                  {place.localTransport.approxDailyINR}
                </p>
                <p className="mt-0.5 text-[11px] text-[#576d67]">
                  {place.localTransport.mode}
                </p>
              </div>
              <div className="rounded-xl border border-[#c7cfc6] p-2.5">
                <div className="flex items-center gap-1.5 font-semibold text-[#263c37]">
                  <Utensils className="h-3.5 w-3.5 text-[#c85a32]" aria-hidden="true" />
                  Daily Food Budget
                </div>
                <p className="mt-1 text-[11px] font-bold text-[#182825]">
                  {place.travelExpenses.dailyFoodEst}
                </p>
                <p className="mt-0.5 text-[11px] text-[#576d67]">
                  Local eateries to casual cafés
                </p>
              </div>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <a
              href={buildIrctcUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg bg-[#1b4d4d] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#1b4d4d]"
            >
              Check Trains (IRCTC)
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
            <a
              href={buildRedbusUrl(place.name)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-[#c7cfc6] bg-[#f2efe8] px-3 py-1.5 text-[11px] font-semibold text-[#3a524c] hover:border-[#1b4d4d]/60 hover:text-[#1b4d4d]"
            >
              Check Buses (RedBus)
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          </div>

          <div className="mt-3 overflow-hidden rounded-xl border border-[#c7cfc6]">
            <div className="bg-[#e7e2d7] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wide text-[#576d67]">
              Typical IRCTC &amp; Bus Fare Bands (One-Way Est.)
            </div>
            <div className="divide-y divide-[#d8ddd6] bg-[#f2efe8]">
              {GENERAL_IRCTC_FARE_BANDS.map((fare) => (
                <div
                  key={fare.mode}
                  className="flex items-center justify-between gap-2 px-3 py-2 text-[11px]"
                >
                  <span className="font-medium text-[#3a524c]">{fare.mode}</span>
                  <span className="shrink-0 font-bold text-[#182825]">
                    {fare.approxPerPersonINR}
                  </span>
                </div>
              ))}
            </div>
          </div>
          <p className="mt-2 text-[10px] text-[#576d67]">
            IRCTC does not offer a free public live-fare API — always verify
            exact fares &amp; seat availability on irctc.co.in.
          </p>
        </section>
      )}

      {/* Live Weather (Open-Meteo) */}
      <WeatherCard cityName={place.name} lat={place.lat} lng={place.lng} />

      {/* Interactive Map (Leaflet + OpenStreetMap) */}
      <TripMapLoader
        title={`${place.name} Map — Top Spots`}
        center={{ lat: place.lat, lng: place.lng }}
        stops={place.highlights.map((spot) => ({
          name: spot.name,
          lat: spot.lat,
          lng: spot.lng,
          subtitle: `${spot.category} • ${spot.approxEntryINR}`,
        }))}
        showRouteLine={false}
      />

      {/* Top Places to Visit */}
      <section className="rounded-2xl border border-[#c7cfc6] bg-[#f2efe8] p-4 shadow-xs">
        <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[#182825]">
          <MapPin className="h-4 w-4 text-[#c85a32]" aria-hidden="true" />
          Top Attractions (Verified)
        </h3>
        <ul className="mt-3 space-y-2.5">
          {place.highlights.map((spot) => (
            <li
              key={spot.name}
              className="rounded-xl border border-[#cfd6ce] bg-[#e7e2d7] p-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#182825]">
                  {spot.name}
                </span>
                <span className="rounded-full border border-[#c7cfc6] bg-[#f2efe8] px-2 py-0.5 text-[10px] font-medium text-[#576d67]">
                  {spot.category}
                </span>
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-[#576d67]">
                {spot.shortNote}
              </p>
              <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-[#263c37]">
                  Entry: {spot.approxEntryINR}
                </span>
                <a
                  href={buildExactMapUrl(spot.name, place.name, place.name)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#c85a32] hover:underline"
                >
                  Directions <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
                </a>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* Food List */}
      <section className="rounded-2xl border border-[#c7cfc6] bg-[#f2efe8] p-4 shadow-xs">
        <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[#182825]">
          <Utensils className="h-4 w-4 text-[#c85a32]" aria-hidden="true" />
          What to Eat &amp; Typical Cost
        </h3>
        <ul className="mt-2.5 divide-y divide-[#d8ddd6]">
          {place.foodAndCafes.map((food) => (
            <li
              key={food.name}
              className="flex items-center justify-between gap-3 py-2 text-xs"
            >
              <div>
                <div className="font-semibold text-[#182825]">{food.name}</div>
                <div className="text-[11px] text-[#576d67]">
                  {food.specialty}
                </div>
              </div>
              <span className="shrink-0 rounded-md bg-[#e3e9e4] px-2 py-0.5 text-[11px] font-semibold text-[#263c37]">
                {food.approxMealINR}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-2 border-t border-[#cfd6ce] pt-2 text-[11px] text-[#576d67]">
          <strong className="text-[#3a524c]">Arrival Hub:</strong>{" "}
          {place.intercityNote}
        </p>
      </section>
    </div>
  );
}
