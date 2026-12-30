# SSTM — Smart Stay & Travel Mate

A mobile-friendly AI trip planning companion for destinations across India — built with **100% free services** (no paid APIs, no credit card).

## Features
- **Full-Screen Login & Sign Up:** Local account auth with salted `scrypt` password hashing and persistent sessions (`backend/data/sessions.json`).
- **Proper Home Page Layout:** Airy navigation with **Home**, **Planner**, **Explore**, **Split**, and **Saved** tabs (desktop top bar + mobile bottom tab bar).
- **AI Trip Planner & Streaming Chat:** Powered by the official `@google/genai` SDK (`gemini-3.5-flash-lite` by default via `GEMINI_MODEL`), streaming replies with clean Markdown and a friendly `429` rate-limit message.
- **Quick Trip Builder:** Dropdowns for Destination, Origin, Days, Budget, Group, Month, and Interests — builds and sends one single prompt.
- **13 Curated Destinations (incl. 6 Tamil Nadu Gems & Pondicherry):** Real attractions with coordinates, **39 verified real named stays with street addresses**, IRCTC/Bus fare band estimates, food, and local transport.
- **Live AI Discovery for ANY City in India:** `POST /api/discover` uses Gemini (with free-tier Google Search grounding + safe fallback) to discover fresh stays, hidden gems, and cafés beyond the curated list, with `+ More Different Places` support.
- **Interactive Maps & Live Weather:** Leaflet + OpenStreetMap (with attribution) and Open-Meteo 5-day weather forecasts + free city geocoding.
- **Private Group Expense Splitter:** Create member-only trip groups, share a 6-character code or `/?join=CODE` invite link, log expenses, expand any bill for the exact per-person split, and open the **End-of-Trip Final Settlement** report (with Copy for WhatsApp & Print/PDF).
- **Saved Trips (`localStorage`):** Bookmark generated itineraries per signed-in user and reopen or delete them anytime.

## Folder Structure
```text
trippy/
├── backend/              # Separate Express server (port 5000)
│   ├── index.js          # /api/health, /api/places, /api/discover, /api/chat, /api/auth/*, /api/groups/*
│   ├── auth.js           # Salted scrypt auth & persistent sessions
│   ├── groups.js         # Private groups & paise-accurate settlement math
│   ├── places.js         # Loads data/places.json & sends only relevant entries to Gemini
│   ├── prompt.js         # Companion personality, strict estimate rules & JSON schema
│   ├── .env.local        # GEMINI_API_KEY & GEMINI_MODEL (gitignored — NEVER commit)
│   └── data/             # Local users, sessions & groups JSON (gitignored)
├── data/
│   └── places.json       # Curated sample data for 13 Indian destinations
├── src/
│   ├── app/              # Next.js App Router (port 3000)
│   ├── components/       # HomeView, ChatPanel, TripBuilderForm, DestinationCard, ItineraryCard,
│   │                     # AiDiscoverSection, AiCityExplorer, GroupSplitPanel, SavedTripsView,
│   │                     # LoginPage, TripMap, WeatherCard
│   └── lib/              # types.ts, itinerary.ts, fares.ts, weather.ts, storage.ts
├── .env.local            # NEXT_PUBLIC_API_URL=http://localhost:5000 (no secrets!)
└── legacy/               # Backup of original Vite/Express setup (gitignored)
```

## How to Run (Two Terminals)

### 1. Start the Backend
```bash
cd backend
npm install
npm run dev
```
Runs at `http://localhost:5000` (check `http://localhost:5000/api/health`).

### 2. Start the Frontend
```bash
npm install
npm run dev
```
Open `http://localhost:3000`.

### Testing Two Users in Group Split
1. Open `http://localhost:3000` in a normal browser window and **Sign Up** as User 1.
2. Go to **Split**, create a private group, and click **Copy Invite Link**.
3. Open an **Incognito window** (`Ctrl+Shift+N`), paste the invite link, **Sign Up** as User 2, and log expenses to see the live split!

## Important Notes
- **Estimates Only:** All room rates, IRCTC/bus fares, food costs, and entry fees are approximate estimates — always verify live prices, availability, and timings on official sites before booking.
- **Security:** `GEMINI_API_KEY` lives only in `backend/.env.local` (never exposed to the browser, never committed). Local auth is great for learning/demos; for public production apps, switch to a managed auth provider like Supabase Auth or Firebase Auth.
- **Free Tier Privacy:** On Google AI Studio's free tier, prompts may be used by Google to improve the service — avoid entering sensitive personal details in chat.
