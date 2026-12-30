"use client";

import { FormEvent, useState } from "react";
import {
  ArrowRight,
  Bookmark,
  MapPin,
  MessageCircle,
  Route,
  Search,
  Sparkles,
  Users,
} from "lucide-react";
import type { AuthUser, PlaceSummary } from "@/lib/types";
import { POPULAR_CIRCUITS, type MultiCityCircuit } from "@/lib/circuits";

interface HomeViewProps {
  authUser: AuthUser;
  places: PlaceSummary[];
  savedCount: number;
  onSearchCity: (city: string) => void;
  onSelectPlace: (id: string) => void;
  onSelectCircuit: (circuit: MultiCityCircuit) => void;
  onOpenPlanner: () => void;
  onOpenSplit: () => void;
  onOpenSaved: () => void;
}

export default function HomeView({
  authUser,
  places,
  savedCount,
  onSearchCity,
  onSelectPlace,
  onSelectCircuit,
  onOpenPlanner,
  onOpenSaved,
  onOpenSplit,
}: HomeViewProps) {
  const [searchInput, setSearchInput] = useState("");
  const [filter, setFilter] = useState<"all" | "tamilnadu">("all");

  const firstName = authUser.name.split(" ")[0] || authUser.name;
  const tnCount = places.filter((p) => p.state === "Tamil Nadu").length;
  const visiblePlaces =
    filter === "tamilnadu"
      ? places.filter((p) => p.state === "Tamil Nadu")
      : places;

  function handleSearch(e: FormEvent) {
    e.preventDefault();
    const city = searchInput.trim();
    if (city.length < 2) return;
    onSearchCity(city);
    setSearchInput("");
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-8 px-4 py-7 sm:px-6 sm:py-10">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-[#2e6963] bg-gradient-to-br from-[#133434] via-[#1c4b4b] to-[#28635e] px-6 py-10 text-white shadow-sm sm:px-10 sm:py-12">
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-[#c85a32]/15 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-20 -left-10 h-56 w-56 rounded-full bg-white/5 blur-xl" />

        <div className="relative max-w-2xl">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-medium text-[#f4f1ea]">
            <Sparkles className="h-3 w-3 text-[#f4b092]" aria-hidden="true" />
            Welcome back, {firstName}
          </div>

          <h2 className="mt-4 text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
            Where should your next India trip take you?
          </h2>
          <p className="mt-2.5 text-sm leading-relaxed text-[#d7e8e3]">
            Plan itineraries with AI, discover real stays &amp; hidden gems for
            any city in India, check live weather &amp; maps, and split group
            expenses privately.
          </p>

          {/* Primary Search Bar for ANY Indian City */}
          <form
            onSubmit={handleSearch}
            className="mt-6 flex flex-col gap-2.5 sm:flex-row"
          >
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-[#576d67]"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search any city — Jaipur, Hampi, Rishikesh, Goa..."
                className="h-11 w-full rounded-xl border border-transparent bg-[#f4f1ea] pl-10 pr-4 text-sm text-[#182825] placeholder:text-[#6f827c] focus:border-[#c85a32] focus:outline-none focus:ring-2 focus:ring-[#c85a32]/30"
              />
            </div>
            <button
              type="submit"
              disabled={searchInput.trim().length < 2}
              className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#c85a32] px-6 text-sm font-semibold text-white shadow-xs transition hover:bg-[#b54d27] disabled:opacity-60"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              Explore with AI
            </button>
          </form>
        </div>
      </section>

      {/* Clean Quick Action Cards */}
      <section className="grid gap-4 sm:grid-cols-3">
        <button
          type="button"
          onClick={onOpenPlanner}
          className="group flex items-start gap-3.5 rounded-2xl border border-[#c7cfc6] bg-[#f2efe8] p-5 text-left shadow-xs transition hover:-translate-y-0.5 hover:border-[#c85a32] hover:shadow-sm"
        >
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#1b4d4d] text-white">
            <MessageCircle className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-bold text-[#182825] group-hover:text-[#b54d27]">
              AI Trip Planner
            </h3>
            <p className="mt-0.5 text-xs text-[#576d67]">
              Use the Quick Trip Builder or chat to generate full itineraries &amp;
              fares.
            </p>
            <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[#1b4d4d]">
              Open Planner <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={onOpenSplit}
          className="group flex items-start gap-3.5 rounded-2xl border border-[#c7cfc6] bg-[#f2efe8] p-5 text-left shadow-xs transition hover:-translate-y-0.5 hover:border-[#c85a32] hover:shadow-sm"
        >
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#c85a32] text-white">
            <Users className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-bold text-[#182825] group-hover:text-[#b54d27]">
              Private Group Split
            </h3>
            <p className="mt-0.5 text-xs text-[#576d67]">
              Invite friends with a link or code, log bills, and settle up in
              one click.
            </p>
            <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[#1b4d4d]">
              Manage Groups <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={onOpenSaved}
          className="group flex items-start gap-3.5 rounded-2xl border border-[#c7cfc6] bg-[#f2efe8] p-5 text-left shadow-xs transition hover:-translate-y-0.5 hover:border-[#c85a32] hover:shadow-sm"
        >
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#2d6a63] text-white">
            <Bookmark className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-bold text-[#182825] group-hover:text-[#b54d27]">
              Saved Trips ({savedCount})
            </h3>
            <p className="mt-0.5 text-xs text-[#576d67]">
              Reopen your bookmarked itineraries and cost estimates anytime.
            </p>
            <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[#1b4d4d]">
              View Saved <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </span>
          </div>
        </button>
      </section>

      {/* Popular Curated Destinations */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold tracking-tight text-[#182825]">
              Popular Destinations
            </h2>
            <p className="mt-0.5 text-xs text-[#475b56]">
              Start with our verified sample guides — each includes live AI
              discovery for even more stays &amp; hidden gems.
            </p>
          </div>

          {places.length > 0 && (
            <div className="flex rounded-xl border border-[#c7cfc6] bg-[#f2efe8] p-1">
              <button
                type="button"
                onClick={() => setFilter("all")}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                  filter === "all"
                    ? "bg-[#1b4d4d] text-white"
                    : "text-[#475b56] hover:bg-[#e3e9e4]"
                }`}
              >
                All ({places.length})
              </button>
              <button
                type="button"
                onClick={() => setFilter("tamilnadu")}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                  filter === "tamilnadu"
                    ? "bg-[#c85a32] text-white"
                    : "text-[#475b56] hover:bg-[#e3e9e4]"
                }`}
              >
                Tamil Nadu ({tnCount})
              </button>
            </div>
          )}
        </div>

        {places.length === 0 ? (
          <div className="rounded-2xl border border-[#c7cfc6] bg-[#f2efe8] p-6 text-center text-xs text-[#475b56]">
            Start the backend server (
            <code className="rounded bg-[#e3e9e4] px-1.5 py-0.5">
              cd backend &amp;&amp; npm run dev
            </code>
            ) to load curated destination guides.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visiblePlaces.map((place) => (
              <button
                key={place.id}
                type="button"
                onClick={() => onSelectPlace(place.id)}
                className="group flex flex-col justify-between rounded-2xl border border-[#c7cfc6] bg-[#f2efe8] p-5 text-left shadow-xs transition hover:-translate-y-0.5 hover:border-[#1b4d4d] hover:shadow-md"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#475b56]">
                      <MapPin
                        className="h-3.5 w-3.5 text-[#c85a32]"
                        aria-hidden="true"
                      />
                      {place.state}
                    </span>
                    <span className="rounded-full bg-[#e3e9e4] px-2.5 py-0.5 text-[10px] font-semibold text-[#263c37]">
                      {place.idealDays}
                    </span>
                  </div>

                  <h3 className="mt-2.5 text-lg font-bold text-[#182825] group-hover:text-[#1b4d4d]">
                    {place.name}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#475b56]">
                    {place.tagline}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[#d8ddd6] pt-3">
                  <span className="text-xs font-bold text-[#182825]">
                    Stays from ₹{place.minBudgetNightlyINR}/night*
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#c85a32]">
                    Explore <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}

        <p className="text-[11px] text-[#576d67]">
          *All prices, fares &amp; timings shown across SSTM are
          approximate estimates — always verify live rates before booking.
        </p>
      </section>

      {/* Multi-City Circuit Roadtrip Routes */}
      <section className="space-y-4">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-extrabold tracking-tight text-[#182825]">
            <Route className="h-5 w-5 text-[#c85a32]" aria-hidden="true" />
            Multi-City Circuits
          </h2>
          <p className="mt-0.5 text-xs text-[#475b56]">
            Explore iconic multi-stop routes plotted together on one combined
            OpenStreetMap map.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {POPULAR_CIRCUITS.map((circuit) => (
            <button
              key={circuit.id}
              type="button"
              onClick={() => onSelectCircuit(circuit)}
              className="group flex flex-col justify-between rounded-2xl border border-[#c7cfc6] bg-[#f2efe8] p-5 text-left shadow-xs transition hover:-translate-y-0.5 hover:border-[#c85a32] hover:shadow-md"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-[10px]">
                  <span className="font-semibold uppercase tracking-wide text-[#c85a32]">
                    {circuit.region}
                  </span>
                  <span className="rounded-full bg-[#d6e6e1] px-2 py-0.5 font-semibold text-[#143b3b]">
                    {circuit.idealDays}
                  </span>
                </div>
                <h3 className="mt-2 text-base font-bold text-[#182825] group-hover:text-[#1b4d4d]">
                  {circuit.title}
                </h3>
                <p className="mt-1 text-[11px] font-semibold text-[#1b4d4d]">
                  {circuit.stops.map((s) => s.name).join(" → ")}
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-[#475b56]">
                  {circuit.tagline}
                </p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1 border-t border-[#d8ddd6] pt-3 text-xs font-semibold text-[#c85a32]">
                View Route Map &amp; Plan{" "}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
