import { MongoClient } from "mongodb";

let client = null;
let db = null;
let connectionStatus = "not-configured"; // "not-configured" | "connected" | "error"
let lastErrorMessage = null;

export function isMongoConfigured() {
  return Boolean(process.env.MONGODB_URI?.trim());
}

export function getDb() {
  return db;
}

export function getDatabaseStatus() {
  if (!isMongoConfigured()) {
    return {
      mode: "local-json",
      connected: true,
      note: "Set MONGODB_URI in backend/.env.local to switch to MongoDB Atlas.",
    };
  }
  return {
    mode: connectionStatus === "connected" ? "mongodb-atlas" : "mongodb-error",
    connected: connectionStatus === "connected",
    ...(lastErrorMessage ? { error: lastErrorMessage } : {}),
  };
}

/**
 * Connects to MongoDB Atlas if MONGODB_URI is set in backend/.env.local.
 * If not set yet, SSTM continues safely with local JSON demo files.
 */
export async function connectDatabase() {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    connectionStatus = "not-configured";
    console.log(
      "[SSTM DB] MONGODB_URI not set — using local JSON files (backend/data/)."
    );
    return null;
  }

  const dbName = process.env.MONGODB_DB_NAME?.trim() || "sstm";

  try {
    client = new MongoClient(uri, {
      serverSelectionTimeoutMS: 8000,
    });
    await client.connect();
    db = client.db(dbName);

    // Ensure helpful unique & TTL indexes (safe to call on every startup).
    await Promise.all([
      db.collection("users").createIndex({ email: 1 }, { unique: true }),
      db.collection("users").createIndex({ id: 1 }, { unique: true }),
      db.collection("sessions").createIndex({ token: 1 }, { unique: true }),
      db
        .collection("sessions")
        .createIndex({ expiresAtDate: 1 }, { expireAfterSeconds: 0 }),
      db.collection("groups").createIndex({ code: 1 }, { unique: true }),
      db.collection("groups").createIndex({ memberUserIds: 1 }),
      db.collection("saved_trips").createIndex({ userId: 1 }, { unique: true }),
      db.collection("chat_states").createIndex({ userId: 1 }, { unique: true }),
    ]);

    connectionStatus = "connected";
    lastErrorMessage = null;
    console.log(`[SSTM DB] Connected to MongoDB Atlas (database: "${dbName}").`);
    return db;
  } catch (err) {
    connectionStatus = "error";
    db = null;
    const msg = err instanceof Error ? err.message : "Unknown connection error";
    lastErrorMessage = msg;
    console.error("[SSTM DB] Could not connect to MongoDB Atlas:", msg);
    console.error(
      "[SSTM DB] Tip: Check your Atlas password (URL-encode special characters) and Network Access IP allowlist."
    );
    return null;
  }
}

export async function closeDatabase() {
  if (client) {
    try {
      await client.close();
    } catch {
      // Ignore close errors during shutdown
    }
    client = null;
    db = null;
  }
}
