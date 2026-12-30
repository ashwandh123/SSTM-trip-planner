import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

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

function createSession(userId) {
  const token = crypto.randomBytes(32).toString("hex");
  const sessions = readSessions();
  // Clean up any expired tokens opportunistically.
  const now = Date.now();
  for (const [k, s] of Object.entries(sessions)) {
    if (!s || now > s.expiresAt) delete sessions[k];
  }
  sessions[token] = { userId, expiresAt: now + SESSION_TTL_MS };
  writeSessions(sessions);
  return token;
}

export function findUserByEmail(email) {
  const cleanEmail = String(email || "").trim().toLowerCase();
  if (!cleanEmail) return null;
  const users = readUsers();
  const user = users.find((u) => u.email === cleanEmail);
  return user ? publicUser(user) : null;
}

export function registerUser({ name, email, password }) {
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

  const users = readUsers();
  if (users.some((u) => u.email === cleanEmail)) {
    return {
      error:
        "An account with this email already exists. Try logging in instead.",
      status: 409,
    };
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

  users.push(newUser);
  writeUsers(users);

  const token = createSession(newUser.id);
  return { user: publicUser(newUser), token };
}

export function loginUser({ email, password }) {
  const cleanEmail = String(email || "").trim().toLowerCase();
  const rawPassword = String(password || "");

  if (!cleanEmail || !rawPassword) {
    return { error: "Please enter both email and password.", status: 400 };
  }

  const users = readUsers();
  const user = users.find((u) => u.email === cleanEmail);
  if (
    !user ||
    !verifyPassword(rawPassword, user.passwordSalt, user.passwordHash)
  ) {
    return { error: "Incorrect email or password.", status: 401 };
  }

  const token = createSession(user.id);
  return { user: publicUser(user), token };
}

export function getUserByToken(token) {
  if (!token) return null;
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

export function logoutToken(token) {
  if (!token) return;
  const sessions = readSessions();
  if (sessions[token]) {
    delete sessions[token];
    writeSessions(sessions);
  }
}
