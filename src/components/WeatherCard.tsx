"use client";

import { useEffect, useState } from "react";
import { CloudSun, Droplets, AlertCircle } from "lucide-react";
import { fetchForecast, type DailyWeather } from "@/lib/weather";

interface WeatherCardProps {
  cityName: string;
  lat: number;
  lng: number;
}

export default function WeatherCard({ cityName, lat, lng }: WeatherCardProps) {
  const [forecast, setForecast] = useState<DailyWeather[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const data = await fetchForecast(lat, lng, controller.signal);
        if (active) {
          setForecast(data);
        }
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        if (active) {
          setError("Could not load live weather right now.");
          setForecast(null);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void load();
    return () => {
      active = false;
      controller.abort();
    };
  }, [lat, lng]);

  return (
    <section className="rounded-2xl border border-[#c7cfc6] bg-[#f2efe8] p-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[#182825]">
          <CloudSun className="h-4 w-4 text-[#c85a32]" aria-hidden="true" />
          5-Day Weather in {cityName}
        </h3>
        <a
          href="https://open-meteo.com/"
          target="_blank"
          rel="noopener noreferrer"
          className="text-[10px] font-medium text-[#c85a32] hover:underline"
        >
          Open-Meteo (free)
        </a>
      </div>

      {loading ? (
        <div className="mt-3 grid grid-cols-5 gap-2">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div
              key={idx}
              className="h-24 animate-pulse rounded-xl bg-[#e3e9e4]"
            />
          ))}
        </div>
      ) : error || !forecast || forecast.length === 0 ? (
        <div className="mt-3 flex items-center gap-2 rounded-xl border border-[#c7cfc6] bg-[#e7e2d7] px-3 py-2 text-xs text-[#3a524c]">
          <AlertCircle className="h-4 w-4 shrink-0 text-[#576d67]" aria-hidden="true" />
          <span>{error || "Weather forecast unavailable."}</span>
        </div>
      ) : (
        <div className="mt-3 grid grid-cols-5 gap-1.5 sm:gap-2">
          {forecast.map((day) => (
            <div
              key={day.date}
              className="flex flex-col items-center rounded-xl border border-[#cfd6ce] bg-[#e7e2d7] px-1.5 py-2.5 text-center"
            >
              <span className="text-[10px] font-semibold text-[#576d67]">
                {day.dayLabel}
              </span>
              <span
                className="my-1 text-xl leading-none"
                role="img"
                aria-label={day.condition}
                title={day.condition}
              >
                {day.emoji}
              </span>
              <div className="text-[11px] font-bold text-[#182825]">
                {day.tempMax}°
                <span className="ml-0.5 font-normal text-[#576d67]">
                  {day.tempMin}°
                </span>
              </div>
              {day.rainChance !== null && (
                <span className="mt-1 inline-flex items-center gap-0.5 text-[10px] text-[#c85a32]">
                  <Droplets className="h-2.5 w-2.5" aria-hidden="true" />
                  {day.rainChance}%
                </span>
              )}
            </div>
          ))}
        </div>
      )}

      <p className="mt-2.5 text-[10px] text-[#576d67]">
        Live 5-day forecast from today. If your travel dates are later, re-check closer to your trip.
      </p>
    </section>
  );
}
