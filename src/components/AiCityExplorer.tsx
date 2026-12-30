"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, MapPin, Sparkles } from "lucide-react";
import { geocodeIndianCity } from "@/lib/weather";
import AiDiscoverSection from "./AiDiscoverSection";
import TripMapLoader from "./TripMapLoader";
import WeatherCard from "./WeatherCard";

interface AiCityExplorerProps {
  apiBaseUrl: string;
  cityName: string;
  onBack: () => void;
  onPlanCity: (city: string) => void;
}

export default function AiCityExplorer({
  apiBaseUrl,
  cityName,
  onBack,
  onPlanCity,
}: AiCityExplorerProps) {
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(
    null
  );

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    void geocodeIndianCity(cityName, controller.signal)
      .then((pt) => {
        if (active) setCoords(pt);
      })
      .catch(() => {
        if (active) setCoords(null);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [cityName]);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[#2e6963] bg-gradient-to-br from-[#143737] via-[#1c4b4b] to-[#28635e] p-5 text-white shadow-sm">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#cfe3dd] hover:text-white"
        >
          <ArrowLeft className="h-3 w-3" aria-hidden="true" />
          Back to all places
        </button>

        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-[#c85a32] px-2.5 py-0.5 text-[11px] font-medium text-white">
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            Live AI Explorer
          </span>
          <span className="inline-flex items-center gap-1 text-[11px] text-[#d7e8e3]">
            <MapPin className="h-3 w-3" aria-hidden="true" />
            India
          </span>
        </div>

        <h2 className="mt-2 text-2xl font-bold tracking-tight">{cityName}</h2>
        <p className="mt-1 text-xs text-[#e1efea]">
          AI-powered stays, hidden gems, cafés, live Open-Meteo weather, and
          OpenStreetMap view for any destination in India.
        </p>
      </div>

      <AiDiscoverSection
        key={cityName}
        apiBaseUrl={apiBaseUrl}
        destination={cityName}
        autoLoad={true}
        onPlanCity={onPlanCity}
      />

      {coords && (
        <>
          <WeatherCard
            cityName={cityName}
            lat={coords.lat}
            lng={coords.lng}
          />
          <TripMapLoader
            title={`${cityName} — City Map`}
            center={coords}
            stops={[
              {
                name: cityName,
                lat: coords.lat,
                lng: coords.lng,
                subtitle: "City center (Open-Meteo geocoding)",
              },
            ]}
            showRouteLine={false}
          />
        </>
      )}
    </div>
  );
}
