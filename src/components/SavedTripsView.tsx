"use client";

import {
  ArrowRight,
  Bookmark,
  Calendar,
  MapPin,
  Trash2,
  Users,
} from "lucide-react";
import type { SavedTrip } from "@/lib/storage";

interface SavedTripsViewProps {
  trips: SavedTrip[];
  userEmail: string;
  onOpenTrip: (trip: SavedTrip) => void;
  onDeleteTrip: (id: string) => void;
  onStartPlanning: () => void;
}

export default function SavedTripsView({
  trips,
  userEmail,
  onOpenTrip,
  onDeleteTrip,
  onStartPlanning,
}: SavedTripsViewProps) {
  return (
    <div className="mx-auto w-full max-w-4xl space-y-5 px-4 py-7 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight text-[#182825]">
            <Bookmark className="h-5 w-5 text-[#c85a32]" aria-hidden="true" />
            Saved Trips
          </h2>
          <p className="mt-1 text-xs text-[#475b56]">
            Stored locally in this browser for{" "}
            <strong className="text-[#182825]">{userEmail}</strong>. Works
            offline after saving.
          </p>
        </div>
      </div>

      {trips.length === 0 ? (
        <div className="rounded-2xl border border-[#c7cfc6] bg-[#f2efe8] p-10 text-center shadow-xs">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#d6e6e1] text-[#1b4d4d]">
            <Bookmark className="h-5 w-5" aria-hidden="true" />
          </div>
          <h3 className="mt-3 text-base font-bold text-[#182825]">
            No saved trips yet
          </h3>
          <p className="mx-auto mt-1 max-w-sm text-xs text-[#475b56]">
            Generate a trip itinerary in the AI Planner and tap{" "}
            <strong>Save Trip</strong> to keep it right here for later.
          </p>
          <button
            type="button"
            onClick={onStartPlanning}
            className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-[#c85a32] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#b54d27]"
          >
            Plan Your First Trip
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {trips.map((entry) => {
            const { itinerary } = entry;
            const savedDate = new Date(entry.savedAt).toLocaleDateString(
              "en-IN",
              { day: "numeric", month: "short", year: "numeric" }
            );
            return (
              <div
                key={entry.id}
                className="flex flex-col justify-between rounded-2xl border border-[#c7cfc6] bg-[#f2efe8] p-5 shadow-xs"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#e3e9e4] px-2.5 py-0.5 text-[10px] font-semibold text-[#1b4d4d]">
                      <MapPin className="h-3 w-3" aria-hidden="true" />
                      {itinerary.destination}
                    </span>
                    <span className="text-[10px] text-[#576d67]">
                      Saved {savedDate}
                    </span>
                  </div>

                  <h3 className="mt-2.5 text-base font-bold text-[#182825]">
                    {itinerary.title}
                  </h3>
                  {itinerary.summary && (
                    <p className="mt-1 line-clamp-2 text-xs text-[#475b56]">
                      {itinerary.summary}
                    </p>
                  )}

                  <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-[#3a524c]">
                    {itinerary.daysCount && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-[#e7e2d7] px-2 py-0.5">
                        <Calendar className="h-3 w-3" aria-hidden="true" />
                        {itinerary.daysCount} days
                      </span>
                    )}
                    {itinerary.groupLabel && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-[#e7e2d7] px-2 py-0.5">
                        <Users className="h-3 w-3" aria-hidden="true" />
                        {itinerary.groupLabel}
                      </span>
                    )}
                  </div>

                  {itinerary.totalApproxINR && (
                    <p className="mt-2.5 text-xs font-bold text-[#1b4d4d]">
                      {itinerary.totalApproxINR}
                    </p>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#d8ddd6] pt-3">
                  <button
                    type="button"
                    onClick={() => onOpenTrip(entry)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#1b4d4d] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#c85a32]"
                  >
                    Open Trip
                    <ArrowRight className="h-3 w-3" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteTrip(entry.id)}
                    aria-label={`Delete ${itinerary.title}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white/60 px-2.5 py-1.5 text-[11px] font-semibold text-red-700 hover:bg-red-100"
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                    Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
