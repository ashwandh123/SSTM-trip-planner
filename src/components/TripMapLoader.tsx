"use client";

import dynamic from "next/dynamic";
import type { MapStop } from "./TripMap";

const TripMap = dynamic(() => import("./TripMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-64 items-center justify-center rounded-2xl border border-[#c7cfc6] bg-[#f2efe8] text-xs text-[#576d67]">
      Loading interactive map...
    </div>
  ),
});

interface TripMapLoaderProps {
  title: string;
  stops: MapStop[];
  center?: { lat: number; lng: number };
  showRouteLine?: boolean;
}

export default function TripMapLoader(props: TripMapLoaderProps) {
  return <TripMap {...props} />;
}
