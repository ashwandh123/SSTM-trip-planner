import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";
import { buildSystemPrompt } from "./prompt.js";
import {
  findRelevantPlaces,
  getPlaceById,
  getPlacesSummary,
} from "./places.js";
import {
  getUserByToken,
  loginUser,
  logoutToken,
  registerUser,
} from "./auth.js";
import {
  closeDatabase,
  connectDatabase,
  getDatabaseStatus,
} from "./db.js";
import {
  clearUserChatState,
  getUserChatState,
  getUserSavedTrips,
  saveUserChatState,
  saveUserTrips,
} from "./userdata.js";
import {
  addExpenseToPrivateGroup,
  updateExpenseInPrivateGroup,
  addRegisteredMemberByEmail,
  createPrivateGroup,
  deleteExpenseFromPrivateGroup,
  getPrivateGroupByCode,
  joinGroupByCode,
  listGroupsForUser,
  markSettlementPaid,
  unmarkSettlementPaid,
  updateGroupBudget,
  updateMemberUpiId,
} from "./groups.js";

// Load backend/.env.local (never commit this file!)
dotenv.config({ path: ".env.local" });

const app = express();
const PORT = Number(process.env.PORT) || 5000;
const DEFAULT_MODEL = "gemini-3.5-flash-lite";
const MAX_HISTORY_MESSAGES = 20;

const allowedOrigins = (
  process.env.FRONTEND_URL || "http://localhost:3000,http://127.0.0.1:3000"
)
  .split(",")
  .map((o) => o.trim().replace(/\/+$/, ""))
  .filter(Boolean);

app.use(
  cors({
    origin: allowedOrigins,
    methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);
app.use(express.json({ limit: "1mb" }));

app.get("/", (_req, res) => {
  res.json({
    ok: true,
    service: "sstm-backend",
    health: "/api/health",
  });
});

function isRateLimitError(error) {
  if (!error || typeof error !== "object") return false;
  const msg = String(error.message || "").toLowerCase();
  return (
    error.status === 429 ||
    error.code === 429 ||
    msg.includes("429") ||
    msg.includes("resource_exhausted") ||
    msg.includes("quota") ||
    msg.includes("rate limit")
  );
}

// Health check: open http://localhost:5000/api/health to verify the backend is up.
app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    service: "sstm-backend",
    model: process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL,
    apiKeyConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    placesLoaded: getPlacesSummary().length,
    database: getDatabaseStatus(),
  });
});

function extractBearerToken(req) {
  const header = req.headers.authorization || "";
  if (header.startsWith("Bearer ")) {
    return header.slice(7).trim();
  }
  return "";
}

// Auth routes (passwords salted & hashed with Node crypto.scrypt; stored in MongoDB Atlas when configured)
app.post("/api/auth/signup", async (req, res) => {
  const result = await registerUser(req.body || {});
  if (result.error) {
    return res.status(result.status || 400).json({ error: result.error });
  }
  return res.status(201).json({ user: result.user, token: result.token });
});

app.post("/api/auth/login", async (req, res) => {
  const result = await loginUser(req.body || {});
  if (result.error) {
    return res.status(result.status || 401).json({ error: result.error });
  }
  return res.json({ user: result.user, token: result.token });
});

app.get("/api/auth/me", async (req, res) => {
  const user = await getUserByToken(extractBearerToken(req));
  if (!user) {
    return res.status(401).json({ error: "Not signed in." });
  }
  return res.json({ user });
});

app.post("/api/auth/logout", async (req, res) => {
  await logoutToken(extractBearerToken(req));
  return res.json({ ok: true });
});

// Auth middleware: ensures ONLY logged-in users can access private trip groups & user data.
async function requireAuth(req, res, next) {
  const user = await getUserByToken(extractBearerToken(req));
  if (!user) {
    return res.status(401).json({
      error: "Please sign in to access private trip groups.",
    });
  }
  req.user = user;
  next();
}

// Synced per-user Saved Trips & Chat History (MongoDB Atlas when configured, local JSON fallback)
app.get("/api/user/trips", requireAuth, async (req, res) => {
  const trips = await getUserSavedTrips(req.user.id);
  return res.json({ trips });
});

app.put("/api/user/trips", requireAuth, async (req, res) => {
  const trips = await saveUserTrips(req.user.id, req.body?.trips);
  return res.json({ trips });
});

app.get("/api/user/chat", requireAuth, async (req, res) => {
  const chat = await getUserChatState(req.user.id);
  return res.json({ chat });
});

app.put("/api/user/chat", requireAuth, async (req, res) => {
  const chat = await saveUserChatState(req.user.id, req.body || {});
  return res.json({ chat });
});

app.delete("/api/user/chat", requireAuth, async (req, res) => {
  await clearUserChatState(req.user.id);
  return res.json({ ok: true });
});

// Private Trip Group Expense Splitter routes (visible ONLY to invited registered members).
app.get("/api/groups", requireAuth, async (req, res) => {
  const groups = await listGroupsForUser(req.user.id);
  return res.json({ groups });
});

app.post("/api/groups", requireAuth, async (req, res) => {
  const result = await createPrivateGroup(req.body || {}, req.user);
  if (result.error) {
    return res.status(result.status || 400).json({ error: result.error });
  }
  return res.status(201).json({ group: result.group });
});

// Join a private group using a shared invite code / link (must be signed in).
app.post("/api/groups/join", requireAuth, async (req, res) => {
  const result = await joinGroupByCode(req.body?.code, req.user);
  if (result.error) {
    return res.status(result.status || 400).json({ error: result.error });
  }
  return res.json({ group: result.group });
});

app.get("/api/groups/:code", requireAuth, async (req, res) => {
  const result = await getPrivateGroupByCode(req.params.code, req.user);
  if (result.error) {
    return res.status(result.status || 403).json({ error: result.error });
  }
  return res.json({ group: result.group });
});

app.post("/api/groups/:code/members", requireAuth, async (req, res) => {
  const result = await addRegisteredMemberByEmail(
    req.params.code,
    req.body?.email,
    req.user
  );
  if (result.error) {
    return res.status(result.status || 400).json({ error: result.error });
  }
  return res.status(201).json({ group: result.group });
});

app.post("/api/groups/:code/expenses", requireAuth, async (req, res) => {
  const result = await addExpenseToPrivateGroup(
    req.params.code,
    req.body || {},
    req.user
  );
  if (result.error) {
    return res.status(result.status || 400).json({ error: result.error });
  }
  return res.status(201).json({ group: result.group });
});

app.patch(
  "/api/groups/:code/expenses/:expenseId",
  requireAuth,
  async (req, res) => {
    const result = await updateExpenseInPrivateGroup(
      req.params.code,
      req.params.expenseId,
      req.body || {},
      req.user
    );
    if (result.error) {
      return res.status(result.status || 400).json({ error: result.error });
    }
    return res.json({ group: result.group });
  }
);

app.delete(
  "/api/groups/:code/expenses/:expenseId",
  requireAuth,
  async (req, res) => {
    const result = await deleteExpenseFromPrivateGroup(
      req.params.code,
      req.params.expenseId,
      req.user
    );
    if (result.error) {
      return res.status(result.status || 403).json({ error: result.error });
    }
    return res.json({ group: result.group });
  }
);

app.patch("/api/groups/:code/budget", requireAuth, async (req, res) => {
  const result = await updateGroupBudget(
    req.params.code,
    req.body?.budgetTargetINR,
    req.user
  );
  if (result.error) {
    return res.status(result.status || 400).json({ error: result.error });
  }
  return res.json({ group: result.group });
});

app.patch("/api/groups/:code/upi", requireAuth, async (req, res) => {
  const result = await updateMemberUpiId(req.params.code, req.body?.upiId, req.user);
  if (result.error) {
    return res.status(result.status || 400).json({ error: result.error });
  }
  return res.json({ group: result.group });
});

app.post(
  "/api/groups/:code/settlements/mark",
  requireAuth,
  async (req, res) => {
    const result = await markSettlementPaid(
      req.params.code,
      req.body || {},
      req.user
    );
    if (result.error) {
      return res.status(result.status || 400).json({ error: result.error });
    }
    return res.status(201).json({ group: result.group });
  }
);

app.delete(
  "/api/groups/:code/settlements/:paymentId",
  requireAuth,
  async (req, res) => {
    const result = await unmarkSettlementPaid(
      req.params.code,
      req.params.paymentId,
      req.user
    );
    if (result.error) {
      return res.status(result.status || 403).json({ error: result.error });
    }
    return res.json({ group: result.group });
  }
);

// Lightweight list of sample destinations for UI chips/selector.
app.get("/api/places", (_req, res) => {
  res.json({
    disclaimer:
      "Sample approximate data only — always verify live prices, timings, and availability before booking.",
    places: getPlacesSummary(),
  });
});

// Full sample details (highlights, stays with INR estimates, food, transport) for one city.
app.get("/api/places/:id", (req, res) => {
  const place = getPlaceById(req.params.id);
  if (!place) {
    return res.status(404).json({ error: "Destination not found in sample data." });
  }
  return res.json({
    disclaimer:
      "Sample approximate data only — always verify live prices, timings, and availability before booking.",
    place,
  });
});

function extractJsonBlock(text) {
  if (!text) return null;
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : text.trim();
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(candidate.slice(start, end + 1));
  } catch {
    return null;
  }
}

function extractGroundingSources(response) {
  const chunks =
    response?.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
  const seen = new Set();
  const sources = [];
  for (const chunk of chunks) {
    const uri = chunk?.web?.uri;
    const title = chunk?.web?.title;
    if (uri && !seen.has(uri) && sources.length < 6) {
      seen.add(uri);
      sources.push({ title: title || uri, url: uri });
    }
  }
  return sources;
}

// Simple in-memory cache so revisiting the same city doesn't burn free-tier quota.
const discoverCache = new Map();
const DISCOVER_CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes

// Live AI Discovery endpoint: discovers MORE real stays, hidden gems, and cafés
// for ANY Indian destination (beyond the pre-built sample JSON) using Gemini +
// free-tier Google Search grounding (with safe fallback if grounding hits quota/error).
app.post("/api/discover", async (req, res) => {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;

  if (!apiKey) {
    return res.status(500).json({
      error:
        "Missing GEMINI_API_KEY on the backend server. Add it to backend/.env.local and restart the backend.",
    });
  }

  const destination = String(req.body?.destination || "").trim();
  const focus = String(req.body?.focus || "all vibes").trim();
  const excludeNames = Array.isArray(req.body?.excludeNames)
    ? req.body.excludeNames
        .map((n) => String(n || "").trim())
        .filter(Boolean)
        .slice(0, 40)
    : [];

  if (destination.length < 2) {
    return res
      .status(400)
      .json({ error: "Please enter a destination name in India." });
  }

  const cacheKey = `${destination.toLowerCase()}|${focus.toLowerCase()}|${excludeNames
    .slice()
    .sort()
    .join(",")
    .toLowerCase()}`;
  const cached = discoverCache.get(cacheKey);
  if (cached && Date.now() - cached.savedAt < DISCOVER_CACHE_TTL_MS) {
    console.log(`[discover] cache hit for ${destination} (${focus})`);
    return res.json(cached.payload);
  }

  const excludeClause =
    excludeNames.length > 0
      ? `\nDO NOT repeat any of these already-shown places or stays: ${excludeNames.join(
          ", "
        )}.`
      : "";

  const prompt = `Suggest fresh, real, well-known travel recommendations for **${destination}, India** tailored to: **${focus}**.${excludeClause}

Return ONLY valid JSON (no markdown commentary outside the JSON) with this exact shape:
{
  "destination": "${destination}",
  "overview": "1–2 warm sentences capturing why ${destination} is worth visiting.",
  "stays": [
    {
      "name": "Real specific property name",
      "tier": "Budget" | "Mid-Range" | "Comfort",
      "area": "Real neighborhood / road",
      "approxNightlyINR": "₹X–₹Y/night (est.)",
      "note": "Why it fits & reminder to verify live rates"
    }
  ],
  "hiddenGems": [
    {
      "name": "Real lesser-known spot or experience",
      "category": "Nature" | "Heritage" | "Viewpoint" | "Culture" | "Beach" | "Adventure" | "Temple",
      "approxEntryINR": "Free or ₹X–₹Y (est.)",
      "shortNote": "Concise 1-sentence reason to visit"
    }
  ],
  "cafesAndFood": [
    {
      "name": "Real restaurant, café, or street food lane",
      "specialty": "Signature dish or vibe",
      "approxMealINR": "₹X–₹Y/person (est.)"
    }
  ],
  "disclaimer": "AI-generated estimates — verify live prices, timings, and availability before booking."
}

Rules:
- Provide **6 distinct real named stays** (2 Budget, 2 Mid-Range, 2 Comfort). NEVER use generic names like "Local Hostel" or "Budget Guesthouse".
- Provide **5 distinct real hidden gems / experiences**.
- Provide **4 distinct real cafés, restaurants, or famous local food spots**.
- Label every rupee figure as an approximate estimate. Never claim confirmed bookings or live seat/room availability.`;

  try {
    const ai = new GoogleGenAI({ apiKey });
    let response = null;
    let usedSearchGrounding = false;

    // First try Gemini with free-tier Google Search grounding.
    // If Search grounding fails OR hits its separate quota (429), fall back to
    // standard Gemini generation so the user still gets great recommendations!
    try {
      response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          temperature: 0.7,
          maxOutputTokens: 3072,
          tools: [{ googleSearch: {} }],
        },
      });
      usedSearchGrounding = true;
    } catch (groundingErr) {
      console.warn(
        "[discover] Google Search grounding unavailable/limited, retrying without tool:",
        groundingErr?.status || groundingErr?.code || "",
        groundingErr?.message || groundingErr
      );
      response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          temperature: 0.75,
          maxOutputTokens: 3072,
          responseMimeType: "application/json",
        },
      });
    }

    const parsed = extractJsonBlock(response?.text || "");
    if (!parsed || !Array.isArray(parsed.stays)) {
      return res.status(502).json({
        error:
          "AI returned an unexpected format. Please tap Discover again to retry.",
      });
    }

    const groundingSources = usedSearchGrounding
      ? extractGroundingSources(response)
      : [];

    const payload = {
      destination: parsed.destination || destination,
      overview: parsed.overview || "",
      stays: parsed.stays.slice(0, 8),
      hiddenGems: Array.isArray(parsed.hiddenGems)
        ? parsed.hiddenGems.slice(0, 6)
        : [],
      cafesAndFood: Array.isArray(parsed.cafesAndFood)
        ? parsed.cafesAndFood.slice(0, 6)
        : [],
      disclaimer:
        parsed.disclaimer ||
        "AI-generated estimates — verify live prices, timings, and availability before booking.",
      usedSearchGrounding: usedSearchGrounding && groundingSources.length > 0,
      groundingSources,
    };

    discoverCache.set(cacheKey, { savedAt: Date.now(), payload });
    return res.json(payload);
  } catch (error) {
    console.error("SSTM discover error:", error);
    if (isRateLimitError(error)) {
      return res.status(429).json({
        error:
          "SSTM hit the free-tier rate limit for a moment. Please wait 30–60 seconds and try again!",
      });
    }
    return res.status(500).json({
      error:
        "Could not fetch fresh AI suggestions right now. Please check your connection and try again.",
    });
  }
});

app.post("/api/chat", async (req, res) => {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;

  if (!apiKey) {
    return res.status(500).json({
      error:
        "Missing GEMINI_API_KEY on the backend server. Add it to backend/.env.local and restart the backend.",
    });
  }

  const incomingMessages = req.body?.messages;
  const selectedDestinationId = req.body?.selectedDestinationId || null;

  if (!Array.isArray(incomingMessages) || incomingMessages.length === 0) {
    return res
      .status(400)
      .json({ error: "Please send at least one message." });
  }

  // Validate and trim conversation history to keep requests fast and within free-tier limits.
  const validMessages = incomingMessages
    .filter(
      (msg) =>
        msg &&
        typeof msg === "object" &&
        (msg.role === "user" || msg.role === "assistant") &&
        typeof msg.content === "string" &&
        msg.content.trim().length > 0
    )
    .slice(-MAX_HISTORY_MESSAGES);

  if (
    validMessages.length === 0 ||
    validMessages[validMessages.length - 1].role !== "user"
  ) {
    return res
      .status(400)
      .json({ error: "The latest message must be from the user." });
  }

  // Attach ONLY the matching destination entry/entries from data/places.json.
  const relevantPlaces = findRelevantPlaces(validMessages, selectedDestinationId);
  const systemInstruction = buildSystemPrompt(relevantPlaces);

  console.log(
    `[chat] matched places sent to model: ${
      relevantPlaces.length ? relevantPlaces.map((p) => p.id).join(", ") : "none"
    }`
  );

  // Convert our app's roles ("assistant") to Gemini's expected role ("model").
  const firstUserIndex = validMessages.findIndex((m) => m.role === "user");
  const contents = validMessages.slice(firstUserIndex).map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content.trim() }],
  }));

  try {
    const ai = new GoogleGenAI({ apiKey });

    const responseStream = await ai.models.generateContentStream({
      model,
      contents,
      config: {
        systemInstruction,
        temperature: 0.6,
        maxOutputTokens: 6144,
      },
    });

    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    res.setHeader(
      "X-Matched-Places",
      relevantPlaces.map((p) => p.id).join(",")
    );
    res.setHeader("Access-Control-Expose-Headers", "X-Matched-Places");
    res.flushHeaders?.();

    let clientClosed = false;
    req.on("close", () => {
      clientClosed = true;
    });

    for await (const chunk of responseStream) {
      if (clientClosed) break;
      const text = chunk.text;
      if (text) {
        res.write(text);
      }
    }

    if (!clientClosed) {
      res.end();
    }
  } catch (error) {
    console.error("SSTM backend error:", error);

    if (res.headersSent) {
      if (isRateLimitError(error)) {
        res.write(
          "\n\n[Too many requests right now. Please wait a minute and try again!]"
        );
      }
      res.end();
      return;
    }

    if (isRateLimitError(error)) {
      return res.status(429).json({
        error:
          "SSTM is getting lots of requests right now (free-tier rate limit reached). Please wait about 30–60 seconds and try again!",
      });
    }

    return res.status(500).json({
      error:
        "Sorry, I couldn't reach the trip planner right now. Please check your internet connection, API key, and GEMINI_MODEL setting, then try again.",
    });
  }
});

async function startServer() {
  await connectDatabase();
  const server = app.listen(PORT, "0.0.0.0", () => {
    console.log(`SSTM backend running on port ${PORT}`);
  });

  const shutdown = async () => {
    server.close();
    await closeDatabase();
    process.exit(0);
  };
  process.on("SIGINT", () => void shutdown());
  process.on("SIGTERM", () => void shutdown());
}

void startServer();
