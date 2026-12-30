export interface DailyWeather {
  date: string;
  dayLabel: string;
  weatherCode: number;
  condition: string;
  emoji: string;
  tempMax: number;
  tempMin: number;
  rainChance: number | null;
}

export function describeWeatherCode(code: number): {
  condition: string;
  emoji: string;
} {
  if (code === 0) return { condition: "Clear sky", emoji: "☀️" };
  if (code === 1 || code === 2)
    return { condition: "Partly cloudy", emoji: "⛅" };
  if (code === 3) return { condition: "Overcast", emoji: "☁️" };
  if (code === 45 || code === 48) return { condition: "Foggy", emoji: "🌫️" };
  if (code >= 51 && code <= 57) return { condition: "Drizzle", emoji: "🌦️" };
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82))
    return { condition: "Rain", emoji: "🌧️" };
  if ((code >= 71 && code <= 77) || code === 85 || code === 86)
    return { condition: "Snow", emoji: "❄️" };
  if (code >= 95 && code <= 99)
    return { condition: "Thunderstorm", emoji: "⛈️" };
  return { condition: "Variable", emoji: "🌤️" };
}

function formatDayLabel(isoDate: string, index: number): string {
  if (index === 0) return "Today";
  if (index === 1) return "Tomorrow";
  const date = new Date(`${isoDate}T00:00:00`);
  return date.toLocaleDateString("en-IN", { weekday: "short", day: "numeric" });
}

interface OpenMeteoResponse {
  daily?: {
    time?: string[];
    weather_code?: number[];
    temperature_2m_max?: number[];
    temperature_2m_min?: number[];
    precipitation_probability_max?: (number | null)[];
  };
}

export async function fetchForecast(
  lat: number,
  lng: number,
  signal?: AbortSignal
): Promise<DailyWeather[]> {
  const url =
    `https://api.open-meteo.com/v1/forecast` +
    `?latitude=${lat.toFixed(4)}` +
    `&longitude=${lng.toFixed(4)}` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max` +
    `&timezone=auto&forecast_days=5`;

  const response = await fetch(url, { signal });
  if (!response.ok) {
    throw new Error(`Open-Meteo returned status ${response.status}`);
  }

  const data = (await response.json()) as OpenMeteoResponse;
  const times = data.daily?.time || [];
  const codes = data.daily?.weather_code || [];
  const maxTemps = data.daily?.temperature_2m_max || [];
  const minTemps = data.daily?.temperature_2m_min || [];
  const rain = data.daily?.precipitation_probability_max || [];

  return times.map((date, idx) => {
    const code = codes[idx] ?? 0;
    const { condition, emoji } = describeWeatherCode(code);
    return {
      date,
      dayLabel: formatDayLabel(date, idx),
      weatherCode: code,
      condition,
      emoji,
      tempMax: Math.round(maxTemps[idx] ?? 0),
      tempMin: Math.round(minTemps[idx] ?? 0),
      rainChance: rain[idx] ?? null,
    };
  });
}

interface OpenMeteoGeocodeResponse {
  results?: Array<{
    name?: string;
    latitude?: number;
    longitude?: number;
    country_code?: string;
  }>;
}

/**
 * Free geocoding via Open-Meteo (no API key or credit card) so even custom
 * Indian cities outside data/places.json get live weather and a centered map.
 */
export async function geocodeIndianCity(
  cityName: string,
  signal?: AbortSignal
): Promise<{ lat: number; lng: number } | null> {
  const clean = cityName.trim();
  if (!clean) return null;
  const url =
    `https://geocoding-api.open-meteo.com/v1/search` +
    `?name=${encodeURIComponent(clean)}&count=3&language=en&format=json`;
  const res = await fetch(url, { signal });
  if (!res.ok) return null;
  const data = (await res.json()) as OpenMeteoGeocodeResponse;
  const results = data.results || [];
  const match =
    results.find((r) => r.country_code === "IN") || results[0] || null;
  if (
    match &&
    typeof match.latitude === "number" &&
    typeof match.longitude === "number"
  ) {
    return { lat: match.latitude, lng: match.longitude };
  }
  return null;
}
