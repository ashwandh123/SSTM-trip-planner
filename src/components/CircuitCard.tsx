"use client";

import { ArrowLeft, ArrowRight, Calendar, MapPin, Sparkles, TrainFront } from "lucide-react";
import type { MultiCityCircuit } from "@/lib/circuits";
import TripMapLoader from "./TripMapLoader";

interface CircuitCardProps {
  circuit: MultiCityCircuit;
  onBack: () => void;
  onPlanCircuit: (prompt: string) => void;
}

export default function CircuitCard({
  circuit,
  onBack,
  onPlanCircuit,
}: CircuitCardProps) {
  const routeChain = circuit.stops.map((s) => s.name).join(" → ");

  function handleGenerate() {
    const prompt = `Plan a complete multi-city ROUND-TRIP circuit (${circuit.idealDays}): ${routeChain} (returning to ${circuit.stops[0].name}). Break down each city leg clearly with train/bus/cab travel expenses in travelFares (including round-trip total), give 6 to 8 real named stays across the circuit cities, real local cafés, detailed timed day-by-day schedule, and approximate total INR budget for 2 people.`;
    onPlanCircuit(prompt);
  }

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1b4d4d] hover:text-[#c85a32]"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        Back to Home
      </button>

      {/* Hero Banner */}
      <div className="rounded-3xl border border-[#2e6963] bg-gradient-to-br from-[#143737] via-[#1c4b4b] to-[#28635e] p-6 text-white shadow-sm">
        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span className="rounded-full bg-[#c85a32] px-2.5 py-0.5 font-semibold text-white">
            Multi-City Circuit
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[#f4f1ea]">
            <Calendar className="h-3 w-3" aria-hidden="true" />
            {circuit.idealDays}
          </span>
          <span className="text-[#cfe3dd]">{circuit.region}</span>
        </div>

        <h2 className="mt-3 text-2xl font-extrabold tracking-tight">
          {circuit.title}
        </h2>
        <p className="mt-1 text-sm text-[#e1efea]">{circuit.tagline}</p>

        {/* Visual Route Chain */}
        <div className="mt-4 flex flex-wrap items-center gap-1.5 text-xs font-semibold">
          {circuit.stops.map((stop, idx) => (
            <span key={stop.name} className="inline-flex items-center gap-1.5">
              <span className="rounded-lg bg-white/15 px-2.5 py-1 text-white">
                {idx + 1}. {stop.name}
              </span>
              {idx < circuit.stops.length - 1 && (
                <ArrowRight
                  className="h-3.5 w-3.5 text-[#f4b092]"
                  aria-hidden="true"
                />
              )}
            </span>
          ))}
        </div>

        <p className="mt-3 inline-flex items-center gap-1.5 text-[11px] text-[#d7e8e3]">
          <TrainFront className="h-3.5 w-3.5 text-[#f4b092]" aria-hidden="true" />
          {circuit.approxTransport}
        </p>

        <div className="mt-5">
          <button
            type="button"
            onClick={handleGenerate}
            className="inline-flex items-center gap-2 rounded-xl bg-[#c85a32] px-5 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#b54d27]"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            Generate Full Multi-City AI Itinerary
          </button>
        </div>
      </div>

      {/* Combined Route Map */}
      <TripMapLoader
        title={`${circuit.title} — Combined Route Map`}
        stops={circuit.stops.map((s, idx) => ({
          name: s.name,
          lat: s.lat,
          lng: s.lng,
          badge: String(idx + 1),
          subtitle: `${s.nights} • ${s.highlight}`,
        }))}
        showRouteLine={true}
      />

      {/* Stops Breakdown */}
      <section className="rounded-2xl border border-[#c7cfc6] bg-[#f2efe8] p-5 shadow-xs">
        <h3 className="flex items-center gap-1.5 text-sm font-bold text-[#182825]">
          <MapPin className="h-4 w-4 text-[#c85a32]" aria-hidden="true" />
          Circuit Stops Overview
        </h3>
        <ol className="mt-3 space-y-2.5">
          {circuit.stops.map((stop, idx) => (
            <li
              key={stop.name}
              className="flex items-start gap-3 rounded-xl border border-[#d5dbd3] bg-[#e9e4d9]/70 p-3.5"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#c85a32] text-xs font-bold text-white">
                {idx + 1}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-bold text-[#182825]">
                    {stop.name}{" "}
                    <span className="text-xs font-normal text-[#576d67]">
                      ({stop.state})
                    </span>
                  </span>
                  <span className="rounded-full bg-[#d6e6e1] px-2.5 py-0.5 text-[10px] font-semibold text-[#143b3b]">
                    {stop.nights}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-[#475b56]">
                  {stop.highlight}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
