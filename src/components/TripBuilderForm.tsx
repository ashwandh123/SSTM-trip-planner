"use client";

import { FormEvent, useState } from "react";
import { ChevronDown, ChevronUp, SlidersHorizontal, Sparkles } from "lucide-react";
import type { PlaceSummary } from "@/lib/types";

interface TripBuilderFormProps {
  places: PlaceSummary[];
  defaultDestinationId?: string | null;
  disabled?: boolean;
  isExpanded: boolean;
  onToggleExpand: () => void;
  onGenerate: (prompt: string, selectedPlaceId: string | null) => void;
}

const FROM_CITY_OPTIONS = [
  "Chennai",
  "Bengaluru",
  "Hyderabad",
  "Mumbai",
  "Delhi",
  "Kolkata",
  "Pune",
  "Kochi",
  "Coimbatore",
  "Madurai",
  "Tiruchirappalli (Trichy)",
  "Salem",
  "Thiruvananthapuram",
  "Mysuru",
  "Ahmedabad",
  "Jaipur",
  "Visakhapatnam",
];

const DAYS_OPTIONS = [1, 2, 3, 4, 5, 6, 7];

const BUDGET_OPTIONS = [
  "₹5,000",
  "₹10,000",
  "₹15,000",
  "₹25,000",
  "₹40,000",
  "₹60,000",
  "₹1,00,000+",
];

const GROUP_OPTIONS = [
  "Solo (1 person)",
  "Couple (2 people)",
  "Friends (2 people)",
  "Friends (3–4 people)",
  "Friends (5–6 people)",
  "Family (3–4 people)",
  "Family (5+ people)",
];

const MONTH_OPTIONS = [
  "Flexible",
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const INTEREST_OPTIONS = [
  "Heritage & Forts",
  "Beaches",
  "Hills & Nature",
  "Local Food",
  "Spirituality",
  "Adventure",
  "Photography",
  "Relaxed Cafés",
];

export default function TripBuilderForm({
  places,
  defaultDestinationId,
  disabled = false,
  isExpanded,
  onToggleExpand,
  onGenerate,
}: TripBuilderFormProps) {
  const [destination, setDestination] = useState(
    defaultDestinationId || "jaipur"
  );
  const [customCity, setCustomCity] = useState("");
  const [origin, setOrigin] = useState("Chennai");
  const [customOrigin, setCustomOrigin] = useState("");
  const [days, setDays] = useState(3);
  const [budget, setBudget] = useState("₹15,000");
  const [group, setGroup] = useState("Friends (2 people)");
  const [month, setMonth] = useState("December");
  const [interests, setInterests] = useState<string[]>([
    "Heritage & Forts",
    "Local Food",
  ]);
  const [originError, setOriginError] = useState<string | null>(null);

  function toggleInterest(tag: string) {
    setInterests((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag]
    );
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (disabled) return;

    const cleanOrigin =
      origin === "__custom_from__" ? customOrigin.trim() : origin.trim();
    if (cleanOrigin.length < 2) {
      setOriginError(
        "Please select or enter your starting city (From) to calculate round-trip travel expenses."
      );
      return;
    }
    setOriginError(null);

    const isCustom = destination === "__custom__";
    const matchedPlace = places.find((p) => p.id === destination);
    const cityName = isCustom
      ? customCity.trim() || "a popular destination in India"
      : matchedPlace?.name || destination;

    const monthPart = month === "Flexible" ? "with flexible dates" : `in ${month}`;
    const interestsPart =
      interests.length > 0 ? interests.join(", ") : "sightseeing and local food";

    const singlePrompt = `Plan a complete ${days}-day ROUND-TRIP from ${cleanOrigin} to ${cityName} (and return from ${cityName} back to ${cleanOrigin}) for ${group} ${monthPart} with a total budget of ${budget}. Interests: ${interestsPart}. Please calculate BOTH outbound (${cleanOrigin} -> ${cityName}) and return (${cityName} -> ${cleanOrigin}) travel expenses properly in travelFares (train classes 2S/SL/3A/2A/CC, AC bus/Volvo, and flight if relevant) with round-trip per-person and total group estimates, and include round-trip travel inside costBreakdown.intercityTravel and totalApproxINR. Also give 6 to 8 real named stays (Budget, Mid-Range, Comfort) with group cost math, detailed timed day-by-day stops, and real cafés/restaurants.`;

    onGenerate(singlePrompt, isCustom ? null : matchedPlace?.id || null);
  }

  return (
    <div className="rounded-2xl border border-[#c7cfc6] bg-[#f2efe8] shadow-xs">
      <button
        type="button"
        onClick={onToggleExpand}
        className="flex w-full items-center justify-between px-4 py-2.5 text-left"
      >
        <span className="flex items-center gap-2 text-xs font-semibold text-[#182825]">
          <SlidersHorizontal
            className="h-3.5 w-3.5 text-[#c85a32]"
            aria-hidden="true"
          />
          Quick Trip Builder (select &amp; generate in one click)
        </span>
        {isExpanded ? (
          <ChevronUp className="h-4 w-4 text-[#576d67]" aria-hidden="true" />
        ) : (
          <ChevronDown className="h-4 w-4 text-[#576d67]" aria-hidden="true" />
        )}
      </button>

      {isExpanded && (
        <form
          onSubmit={handleSubmit}
          className="space-y-3 border-t border-[#cfd6ce] px-4 pt-3 pb-4"
        >
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {/* Destination */}
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-medium text-[#576d67]">
                Destination
              </span>
              <select
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                className="h-9 rounded-lg border border-[#c7cfc6] bg-[#e7e2d7] px-2.5 text-xs font-medium text-[#182825] focus:border-[#1b4d4d] focus:bg-[#e3e9e4] focus:outline-none focus:ring-2 focus:ring-[#1b4d4d]/20"
              >
                {places.length > 0 ? (
                  places.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))
                ) : (
                  <>
                    <option value="jaipur">Jaipur</option>
                    <option value="agra">Agra</option>
                    <option value="goa">Goa</option>
                    <option value="munnar">Munnar</option>
                    <option value="varanasi">Varanasi</option>
                    <option value="manali">Manali</option>
                    <option value="ooty">Ooty</option>
                  </>
                )}
                <option value="__custom__">Other city…</option>
              </select>
            </label>

            {/* From City (REQUIRED dropdown) */}
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-medium text-[#475b56]">
                From <span className="font-bold text-[#c85a32]">*</span>
              </span>
              <select
                required
                value={origin}
                onChange={(e) => {
                  setOrigin(e.target.value);
                  setOriginError(null);
                }}
                className={`h-9 rounded-lg border px-2.5 text-xs font-medium text-[#182825] focus:bg-[#f7f5f0] focus:outline-none focus:ring-2 ${
                  originError
                    ? "border-red-400 bg-red-50 focus:border-red-500 focus:ring-red-200"
                    : "border-[#c7cfc6] bg-[#e7e2d7] focus:border-[#1b4d4d] focus:ring-[#1b4d4d]/20"
                }`}
              >
                {FROM_CITY_OPTIONS.map((city) => (
                  <option key={city} value={city}>
                    {city}
                  </option>
                ))}
                <option value="__custom_from__">Other city…</option>
              </select>
            </label>

            {/* Days */}
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-medium text-[#576d67]">
                Days
              </span>
              <select
                value={days}
                onChange={(e) => setDays(Number(e.target.value))}
                className="h-9 rounded-lg border border-[#c7cfc6] bg-[#e7e2d7] px-2.5 text-xs font-medium text-[#182825] focus:border-[#1b4d4d] focus:bg-[#e3e9e4] focus:outline-none focus:ring-2 focus:ring-[#1b4d4d]/20"
              >
                {DAYS_OPTIONS.map((d) => (
                  <option key={d} value={d}>
                    {d} {d === 1 ? "day" : "days"}
                  </option>
                ))}
              </select>
            </label>

            {/* Budget */}
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-medium text-[#576d67]">
                Total Budget
              </span>
              <select
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                className="h-9 rounded-lg border border-[#c7cfc6] bg-[#e7e2d7] px-2.5 text-xs font-medium text-[#182825] focus:border-[#1b4d4d] focus:bg-[#e3e9e4] focus:outline-none focus:ring-2 focus:ring-[#1b4d4d]/20"
              >
                {BUDGET_OPTIONS.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </label>

            {/* Group */}
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-medium text-[#576d67]">
                Group
              </span>
              <select
                value={group}
                onChange={(e) => setGroup(e.target.value)}
                className="h-9 rounded-lg border border-[#c7cfc6] bg-[#e7e2d7] px-2.5 text-xs font-medium text-[#182825] focus:border-[#1b4d4d] focus:bg-[#e3e9e4] focus:outline-none focus:ring-2 focus:ring-[#1b4d4d]/20"
              >
                {GROUP_OPTIONS.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </label>

            {/* Travel Month */}
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-medium text-[#576d67]">
                Travel Month
              </span>
              <select
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                className="h-9 rounded-lg border border-[#c7cfc6] bg-[#e7e2d7] px-2.5 text-xs font-medium text-[#182825] focus:border-[#1b4d4d] focus:bg-[#e3e9e4] focus:outline-none focus:ring-2 focus:ring-[#1b4d4d]/20"
              >
                {MONTH_OPTIONS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {origin === "__custom_from__" && (
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-medium text-[#475b56]">
                Enter starting city <span className="font-bold text-[#c85a32]">*</span>
              </span>
              <input
                type="text"
                value={customOrigin}
                onChange={(e) => {
                  setCustomOrigin(e.target.value);
                  if (originError && e.target.value.trim().length >= 2) {
                    setOriginError(null);
                  }
                }}
                placeholder="e.g. Vellore, Nagpur, Indore"
                required
                className="h-9 rounded-lg border border-[#c7cfc6] bg-[#e7e2d7] px-2.5 text-xs text-[#182825] placeholder:text-[#576d67] focus:border-[#1b4d4d] focus:bg-[#f7f5f0] focus:outline-none focus:ring-2 focus:ring-[#1b4d4d]/20"
              />
            </label>
          )}

          {destination === "__custom__" && (
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-medium text-[#576d67]">
                Enter Indian city
              </span>
              <input
                type="text"
                value={customCity}
                onChange={(e) => setCustomCity(e.target.value)}
                placeholder="e.g. Udaipur, Pondicherry, Rishikesh"
                required
                className="h-9 rounded-lg border border-[#c7cfc6] bg-[#e7e2d7] px-2.5 text-xs text-[#182825] placeholder:text-[#576d67] focus:border-[#1b4d4d] focus:bg-[#e3e9e4] focus:outline-none focus:ring-2 focus:ring-[#1b4d4d]/20"
              />
            </label>
          )}

          {/* Interests multi-select */}
          <div>
            <span className="mb-1.5 block text-[11px] font-medium text-[#576d67]">
              Interests (tap one or more)
            </span>
            <div className="flex flex-wrap gap-1.5">
              {INTEREST_OPTIONS.map((tag) => {
                const active = interests.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleInterest(tag)}
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                      active
                        ? "border-[#1b4d4d] bg-[#1b4d4d] text-white"
                        : "border-[#c7cfc6] bg-[#f2efe8] text-[#576d67] hover:border-[#aeb9ae] hover:bg-[#e3e9e4]"
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
          </div>

          {originError && (
            <p
              role="alert"
              className="rounded-lg border border-red-300 bg-red-100 px-3 py-1.5 text-[11px] font-medium text-red-800"
            >
              {originError}
            </p>
          )}

          <button
            type="submit"
            disabled={
              disabled ||
              (origin === "__custom_from__" && customOrigin.trim().length < 2)
            }
            className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#c85a32] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#b54d27] active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-[#b8c4be] disabled:text-[#475b56]"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            {origin === "__custom_from__" && customOrigin.trim().length < 2
              ? "Enter 'From' city to Generate Plan"
              : "Generate Round-Trip Plan"}
          </button>
        </form>
      )}
    </div>
  );
}
