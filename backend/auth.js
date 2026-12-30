import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getDb } from "./db.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, "data");
const USERS_FILE = path.join(DATA_DIR, "users.json");
const SESSIONS_FILE = path.join(DATA_DIR, "sessions.json");

const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

function ensureStore() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(USERS_FILE)) {
    fs.writeFileSync(USERS_FILE, JSON.stringify({ users: [] }, null, 2), "utf8");
  }
  if (!fs.existsSync(SESSIONS_FILE)) {
    fs.writeFileSync(
      SESSIONS_FILE,
      JSON.stringify({ sessions: {} }, null, 2),
      "utf8"
    );
  }
}

function readUsers() {
  ensureStore();
  try {
    const parsed = JSON.parse(fs.readFileSync(USERS_FILE, "utf8"));
    return Array.isArray(parsed.users) ? parsed.users : [];
  } catch {
    return [];
  }
}

function writeUsers(users) {
  ensureStore();
  fs.writeFileSync(USERS_FILE, JSON.stringify({ users }, null, 2), "utf8");
}

function readSessions() {
  ensureStore();
  try {
    const parsed = JSON.parse(fs.readFileSync(SESSIONS_FILE, "utf8"));
    return parsed && typeof parsed.sessions === "object" ? parsed.sessions : {};
  } catch {
    return {};
  }
}

function writeSessions(sessions) {
  ensureStore();
  fs.writeFileSync(
    SESSIONS_FILE,
    JSON.stringify({ sessions }, null, 2),
    "utf8"
  );
}

function hashPassword(password, salt = crypto.randomBytes(16).toString("hex")) {
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return { salt, hash };
}

function verifyPassword(password, salt, expectedHash) {
  const computed = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHash, "hex");
  if (computed.length !== expected.length) return false;
  return crypto.timingSafeEqual(computed, expected);
}

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
  };
}

async function createSession(userId) {
  const token = crypto.randomBytes(32).toString("hex");
  const now = Date.now();
  const expiresAt = now + SESSION_TTL_MS;

  const db = getDb();
  if (db) {
    await db.collection("sessions").insertOne({
      token,
      userId,
      expiresAt,
      expiresAtDate: new Date(expiresAt),
    });
    return token;
  }

  const sessions = readSessions();
  // Clean up any expired tokens opportunistically.
  for (const [k, s] of Object.entries(sessions)) {
    if (!s || now > s.expiresAt) delete sessions[k];
  }
  sessions[token] = { userId, expiresAt };
  writeSessions(sessions);
  return token;
}

export async function findUserByEmail(email) {
  const cleanEmail = String(email || "").trim().toLowerCase();
  if (!cleanEmail) return null;

  const db = getDb();
  if (db) {
    const user = await db
      .collection("users")
      .findOne({ email: cleanEmail }, { projection: { _id: 0 } });
    return user ? publicUser(user) : null;
  }

  const users = readUsers();
  const user = users.find((u) => u.email === cleanEmail);
  return user ? publicUser(user) : null;
}

export async function registerUser({ name, email, password }) {
  const cleanName = String(name || "").trim();
  const cleanEmail = String(email || "").trim().toLowerCase();
  const rawPassword = String(password || "");

  if (cleanName.length < 2) {
    return {
      error: "Please enter your name (at least 2 characters).",
      status: 400,
    };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return { error: "Please enter a valid email address.", status: 400 };
  }
  if (rawPassword.length < 6) {
    return { error: "Password must be at least 6 characters.", status: 400 };
  }

  const { salt, hash } = hashPassword(rawPassword);
  const newUser = {
    id: crypto.randomUUID(),
    name: cleanName,
    email: cleanEmail,
    passwordSalt: salt,
    passwordHash: hash,
    createdAt: new Date().toISOString(),
  };

  const db = getDb();
  if (db) {
    const existing = await db
      .collection("users")
      .findOne({ email: cleanEmail }, { projection: { _id: 1 } });
    if (existing) {
      return {
        error:
          "An account with this email already exists. Try logging in instead.",
        status: 409,
      };
    }
    await db.collection("users").insertOne({ ...newUser });
    const token = await createSession(newUser.id);
    return { user: publicUser(newUser), token };
  }

  const users = readUsers();
  if (users.some((u) => u.email === cleanEmail)) {
    return {
      error:
        "An account with this email already exists. Try logging in instead.",
      status: 409,
    };
  }

  users.push(newUser);
  writeUsers(users);

  const token = await createSession(newUser.id);
  return { user: publicUser(newUser), token };
}

export async function loginUser({ email, password }) {
  const cleanEmail = String(email || "").trim().toLowerCase();
  const rawPassword = String(password || "");

  if (!cleanEmail || !rawPassword) {
    return { error: "Please enter both email and password.", status: 400 };
  }

  let user = null;
  const db = getDb();
  if (db) {
    user = await db
      .collection("users")
      .findOne({ email: cleanEmail }, { projection: { _id: 0 } });
  } else {
    const users = readUsers();
    user = users.find((u) => u.email === cleanEmail) || null;
  }

  if (
    !user ||
    !verifyPassword(rawPassword, user.passwordSalt, user.passwordHash)
  ) {
    return { error: "Incorrect email or password.", status: 401 };
  }

  const token = await createSession(user.id);
  return { user: publicUser(user), token };
}

export async function getUserByToken(token) {
  if (!token) return null;

  const db = getDb();
  if (db) {
    const session = await db
      .collection("sessions")
      .findOne({ token }, { projection: { _id: 0 } });
    if (!session) return null;
    if (Date.now() > session.expiresAt) {
      await db.collection("sessions").deleteOne({ token });
      return null;
    }
    const user = await db
      .collection("users")
      .findOne({ id: session.userId }, { projection: { _id: 0 } });
    return user ? publicUser(user) : null;
  }

  const sessions = readSessions();
  const session = sessions[token];
  if (!session) return null;
  if (Date.now() > session.expiresAt) {
    delete sessions[token];
    writeSessions(sessions);
    return null;
  }
  const users = readUsers();
  const user = users.find((u) => u.id === session.userId);
  return user ? publicUser(user) : null;
}

export async function logoutToken(token) {
  if (!token) return;

  const db = getDb();
  if (db) {
    await db.collection("sessions").deleteOne({ token });
    return;
  }

  const sessions = readSessions();
  if (sessions[token]) {
    delete sessions[token];
    writeSessions(sessions);
  }
}
