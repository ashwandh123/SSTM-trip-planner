import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getDb } from "./db.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, "data");
const USER_TRIPS_FILE = path.join(DATA_DIR, "user_trips.json");
const USER_CHATS_FILE = path.join(DATA_DIR, "user_chats.json");

function ensureStore(filePath, fallbackObj) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(filePath)) {
    fs.writeFileSync(filePath, JSON.stringify(fallbackObj, null, 2), "utf8");
  }
}

function readJsonMap(filePath) {
  ensureStore(filePath, {});
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, "utf8"));
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeJsonMap(filePath, obj) {
  ensureStore(filePath, {});
  fs.writeFileSync(filePath, JSON.stringify(obj, null, 2), "utf8");
}

// ----- Saved Trips -----

export async function getUserSavedTrips(userId) {
  const db = getDb();
  if (db) {
    const doc = await db.collection("saved_trips").findOne({ userId });
    return Array.isArray(doc?.trips) ? doc.trips : [];
  }
  const map = readJsonMap(USER_TRIPS_FILE);
  return Array.isArray(map[userId]) ? map[userId] : [];
}

export async function saveUserTrips(userId, trips) {
  const cleanTrips = Array.isArray(trips) ? trips.slice(0, 25) : [];
  const db = getDb();
  if (db) {
    await db.collection("saved_trips").updateOne(
      { userId },
      {
        $set: {
          userId,
          trips: cleanTrips,
          updatedAt: new Date().toISOString(),
        },
      },
      { upsert: true }
    );
    return cleanTrips;
  }
  const map = readJsonMap(USER_TRIPS_FILE);
  map[userId] = cleanTrips;
  writeJsonMap(USER_TRIPS_FILE, map);
  return cleanTrips;
}

// ----- Chat History & Active Itinerary -----

export async function getUserChatState(userId) {
  const db = getDb();
  if (db) {
    const doc = await db.collection("chat_states").findOne({ userId });
    if (!doc || !Array.isArray(doc.messages)) return null;
    return {
      messages: doc.messages,
      activeItinerary: doc.activeItinerary ?? null,
      showItineraryPane: Boolean(doc.showItineraryPane),
    };
  }
  const map = readJsonMap(USER_CHATS_FILE);
  const entry = map[userId];
  if (!entry || !Array.isArray(entry.messages)) return null;
  return {
    messages: entry.messages,
    activeItinerary: entry.activeItinerary ?? null,
    showItineraryPane: Boolean(entry.showItineraryPane),
  };
}

export async function saveUserChatState(userId, state) {
  const cleanState = {
    messages: Array.isArray(state?.messages) ? state.messages.slice(-60) : [],
    activeItinerary: state?.activeItinerary ?? null,
    showItineraryPane: Boolean(state?.showItineraryPane),
    updatedAt: new Date().toISOString(),
  };

  const db = getDb();
  if (db) {
    await db.collection("chat_states").updateOne(
      { userId },
      { $set: { userId, ...cleanState } },
      { upsert: true }
    );
    return cleanState;
  }
  const map = readJsonMap(USER_CHATS_FILE);
  map[userId] = cleanState;
  writeJsonMap(USER_CHATS_FILE, map);
  return cleanState;
}

export async function clearUserChatState(userId) {
  const db = getDb();
  if (db) {
    await db.collection("chat_states").deleteOne({ userId });
    return;
  }
  const map = readJsonMap(USER_CHATS_FILE);
  if (map[userId]) {
    delete map[userId];
    writeJsonMap(USER_CHATS_FILE, map);
  }
}
