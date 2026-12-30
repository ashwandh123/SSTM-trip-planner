import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PLACES_FILE = path.resolve(__dirname, "../data/places.json");

let cachedPlaces = null;

export function loadAllPlaces() {
  if (cachedPlaces) return cachedPlaces;
  const raw = fs.readFileSync(PLACES_FILE, "utf8");
  const parsed = JSON.parse(raw);
  cachedPlaces = Array.isArray(parsed.places) ? parsed.places : [];
  return cachedPlaces;
}

export function getPlacesSummary() {
  return loadAllPlaces().map((place) => ({
    id: place.id,
    name: place.name,
    state: place.state,
    tagline: place.tagline,
    accent: place.accent,
    bestMonths: place.bestMonths,
    idealDays: place.idealDays,
    tags: place.tags,
    minBudgetNightlyINR: Math.min(
      ...place.recommendedStays.map((s) => s.minINR)
    ),
  }));
}

export function getPlaceById(id) {
  if (!id || typeof id !== "string") return null;
  const normalized = id.trim().toLowerCase();
  return loadAllPlaces().find((p) => p.id === normalized) || null;
}

/**
 * Finds ONLY the relevant destination entries (max 2) mentioned in the conversation
 * (or explicitly selected in the UI), so we never send all 7 cities to Gemini.
 */
export function findRelevantPlaces(messages = [], selectedDestinationId = null) {
  const all = loadAllPlaces();
  const matched = [];
  const seen = new Set();

  const addMatch = (place) => {
    if (place && !seen.has(place.id) && matched.length < 2) {
      seen.add(place.id);
      matched.push(place);
    }
  };

  // Search from newest message to oldest so the latest destination the user asks about wins.
  for (let i = messages.length - 1; i >= 0; i--) {
    const text = String(messages[i]?.content || "").toLowerCase();
    for (const place of all) {
      const keywords = [place.name.toLowerCase(), ...(place.aliases || [])];
      if (keywords.some((kw) => kw && text.includes(kw))) {
        addMatch(place);
      }
    }
    if (matched.length >= 2) break;
  }

  // If the user explicitly clicked a destination chip and nothing newer overrode it, include it.
  if (matched.length === 0 && selectedDestinationId) {
    addMatch(getPlaceById(selectedDestinationId));
  }

  return matched;
}
