import type { ChatMessage, TripItinerary } from "./types";

export interface SavedTrip {
  id: string;
  savedAt: string;
  itinerary: TripItinerary;
}

export interface StoredChatState {
  messages: ChatMessage[];
  activeItinerary: TripItinerary | null;
  showItineraryPane: boolean;
}

function getScope(userEmail?: string | null): string {
  return (userEmail || "guest").trim().toLowerCase();
}

function getStorageKey(userEmail?: string | null): string {
  return `yatra_buddy_saved_trips_${getScope(userEmail)}`;
}

function getChatStorageKey(userEmail?: string | null): string {
  return `sstm_chat_state_${getScope(userEmail)}`;
}

export function loadChatState(
  userEmail?: string | null
): StoredChatState | null {
  if (typeof window === "undefined" || !userEmail) return null;
  try {
    const raw = window.localStorage.getItem(getChatStorageKey(userEmail));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredChatState>;
    if (!Array.isArray(parsed.messages)) return null;
    return {
      messages: parsed.messages,
      activeItinerary: parsed.activeItinerary ?? null,
      showItineraryPane: Boolean(parsed.showItineraryPane),
    };
  } catch {
    return null;
  }
}

export function saveChatState(
  state: StoredChatState,
  userEmail?: string | null
): void {
  if (typeof window === "undefined" || !userEmail) return;
  try {
    const trimmed: StoredChatState = {
      ...state,
      messages: state.messages.slice(-60),
    };
    window.localStorage.setItem(
      getChatStorageKey(userEmail),
      JSON.stringify(trimmed)
    );
  } catch {
    // Ignore storage quota errors cleanly.
  }
}

export function clearChatState(userEmail?: string | null): void {
  if (typeof window === "undefined" || !userEmail) return;
  try {
    window.localStorage.removeItem(getChatStorageKey(userEmail));
  } catch {
    // Ignore storage errors cleanly.
  }
}

export function loadSavedTrips(userEmail?: string | null): SavedTrip[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(getStorageKey(userEmail));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as SavedTrip[]) : [];
  } catch {
    return [];
  }
}

export function saveTrip(
  itinerary: TripItinerary,
  userEmail?: string | null
): SavedTrip[] {
  if (typeof window === "undefined") return [];
  const current = loadSavedTrips(userEmail);

  // Avoid exact duplicate title + destination spam
  const filtered = current.filter(
    (item) =>
      !(
        item.itinerary.title === itinerary.title &&
        item.itinerary.destination === itinerary.destination
      )
  );

  const entry: SavedTrip = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    savedAt: new Date().toISOString(),
    itinerary,
  };

  const next = [entry, ...filtered].slice(0, 25);
  window.localStorage.setItem(getStorageKey(userEmail), JSON.stringify(next));
  return next;
}

export function deleteSavedTrip(
  tripId: string,
  userEmail?: string | null
): SavedTrip[] {
  if (typeof window === "undefined") return [];
  const next = loadSavedTrips(userEmail).filter((t) => t.id !== tripId);
  window.localStorage.setItem(getStorageKey(userEmail), JSON.stringify(next));
  return next;
}

export function replaceSavedTrips(
  trips: SavedTrip[],
  userEmail?: string | null
): void {
  if (typeof window === "undefined" || !userEmail) return;
  try {
    window.localStorage.setItem(
      getStorageKey(userEmail),
      JSON.stringify(trips.slice(0, 25))
    );
  } catch {
    // Ignore storage quota errors cleanly.
  }
}
