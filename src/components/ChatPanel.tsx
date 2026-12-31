"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import {
  AlertCircle,
  ArrowLeft,
  Bookmark,
  ChevronRight,
  Home,
  LogOut,
  MapPin,
  MessageCircle,
  RotateCcw,
  Send,
  Sparkles,
  Users,
} from "lucide-react";
import type {
  AuthUser,
  ChatMessage,
  PlaceDetail,
  PlaceSummary,
  TripItinerary,
} from "@/lib/types";
import { extractItineraryFromMessage } from "@/lib/itinerary";
import {
  clearChatState,
  deleteSavedTrip,
  loadChatState,
  loadSavedTrips,
  replaceSavedTrips,
  saveChatState,
  saveTrip,
  type SavedTrip,
  type StoredChatState,
} from "@/lib/storage";
import DestinationCard from "./DestinationCard";
import ItineraryCard from "./ItineraryCard";
import TripBuilderForm from "./TripBuilderForm";
import LoginPage from "./LoginPage";
import GroupSplitPanel from "./GroupSplitPanel";
import AiCityExplorer from "./AiCityExplorer";
import HomeView from "./HomeView";
import SavedTripsView from "./SavedTripsView";
import CircuitCard from "./CircuitCard";
import type { MultiCityCircuit } from "@/lib/circuits";

type AppTab = "home" | "planner" | "explore" | "split" | "saved";

const WELCOME_MESSAGE: ChatMessage = {
  id: "welcome",
  role: "assistant",
  content:
    "Vanakkam! I'm **SSTM** (*Smart Stay & Travel Mate*), your India trip companion. Use the **Quick Trip Builder** above to select your options in one click, or ask me about any destination in India!",
  createdAt: "welcome",
};

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000"
).replace(/\/$/, "");

function makeId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export default function ChatPanel() {
  const [activeTab, setActiveTab] = useState<AppTab>("home");
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MESSAGE]);
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [placesList, setPlacesList] = useState<PlaceSummary[]>([]);
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  const [selectedPlace, setSelectedPlace] = useState<PlaceDetail | null>(null);
  const [loadingPlace, setLoadingPlace] = useState(false);
  const [activeItinerary, setActiveItinerary] = useState<TripItinerary | null>(
    null
  );
  const [activeItineraryMsgId, setActiveItineraryMsgId] = useState<
    string | null
  >(null);
  const [showItineraryPane, setShowItineraryPane] = useState(false);
  const [aiExploreCity, setAiExploreCity] = useState<string | null>(null);
  const [selectedCircuit, setSelectedCircuit] =
    useState<MultiCityCircuit | null>(null);
  const [isBuilderExpanded, setIsBuilderExpanded] = useState(true);

  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [pendingJoinCode, setPendingJoinCode] = useState<string | null>(null);

  const [savedTrips, setSavedTrips] = useState<SavedTrip[]>([]);

  const endOfChatRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const chatLoadedForEmailRef = useRef<string | null>(null);
  const syncReadyForTokenRef = useRef<string | null>(null);

  async function pullUserDataFromServer(user: AuthUser, token: string) {
    try {
      const [tripsRes, chatRes] = await Promise.all([
        fetch(`${API_BASE_URL}/api/user/trips`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${API_BASE_URL}/api/user/chat`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);

      // Sync Saved Trips (preserve any existing local trips if Atlas is empty)
      if (tripsRes.ok) {
        const tripsData = (await tripsRes.json()) as { trips?: SavedTrip[] };
        const serverTrips = Array.isArray(tripsData.trips)
          ? tripsData.trips
          : [];
        const localTrips = loadSavedTrips(user.email);
        if (serverTrips.length > 0) {
          replaceSavedTrips(serverTrips, user.email);
          setSavedTrips(serverTrips);
        } else if (localTrips.length > 0) {
          void fetch(`${API_BASE_URL}/api/user/trips`, {
            method: "PUT",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ trips: localTrips }),
          });
        }
      }

      // Sync Chat State (preserve existing local chat if Atlas is empty)
      if (chatRes.ok) {
        const chatData = (await chatRes.json()) as {
          chat?: StoredChatState | null;
        };
        const serverChat = chatData.chat;
        const localChat = loadChatState(user.email);
        if (serverChat && serverChat.messages.length > 0) {
          saveChatState(serverChat, user.email);
          setMessages(serverChat.messages);
          setActiveItinerary(serverChat.activeItinerary ?? null);
          setActiveItineraryMsgId(null);
          setShowItineraryPane(
            Boolean(serverChat.showItineraryPane && serverChat.activeItinerary)
          );
          setIsBuilderExpanded(false);
        } else if (localChat && localChat.messages.length > 0) {
          void fetch(`${API_BASE_URL}/api/user/chat`, {
            method: "PUT",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify(localChat),
          });
        }
      }
    } catch {
      // Offline / backend unreachable — localStorage cache remains active.
    } finally {
      syncReadyForTokenRef.current = token;
    }
  }

  function applyUserChatState(userEmail: string) {
    const stored = loadChatState(userEmail);
    const hasHistory = Boolean(stored && stored.messages.length > 0);
    setMessages(hasHistory ? stored!.messages : [WELCOME_MESSAGE]);
    setActiveItinerary(stored?.activeItinerary ?? null);
    setActiveItineraryMsgId(null);
    setShowItineraryPane(
      Boolean(stored?.showItineraryPane && stored?.activeItinerary)
    );
    setIsBuilderExpanded(!hasHistory);
    setInput("");
    setError(null);
    setSelectedPlaceId(null);
    setSelectedPlace(null);
    setAiExploreCity(null);
    setSelectedCircuit(null);
    chatLoadedForEmailRef.current = userEmail.trim().toLowerCase();
  }

  function clearWorkspaceState() {
    chatLoadedForEmailRef.current = null;
    syncReadyForTokenRef.current = null;
    setMessages([WELCOME_MESSAGE]);
    setActiveItinerary(null);
    setActiveItineraryMsgId(null);
    setShowItineraryPane(false);
    setIsBuilderExpanded(true);
    setInput("");
    setError(null);
    setSelectedPlaceId(null);
    setSelectedPlace(null);
    setAiExploreCity(null);
    setSelectedCircuit(null);
    setSavedTrips([]);
    setActiveTab("home");
  }

  // Persist chat history and active itinerary strictly per logged-in account (localStorage + Atlas sync).
  useEffect(() => {
    if (!authUser || isStreaming) return;
    const normalizedEmail = authUser.email.trim().toLowerCase();
    if (chatLoadedForEmailRef.current !== normalizedEmail) return;
    const hasUserMessage = messages.some((m) => m.id !== "welcome");
    if (!hasUserMessage && !activeItinerary) {
      clearChatState(authUser.email);
      return;
    }
    const payload: StoredChatState = {
      messages,
      activeItinerary,
      showItineraryPane,
    };
    saveChatState(payload, authUser.email);

    if (!authToken || syncReadyForTokenRef.current !== authToken) return;
    const timer = window.setTimeout(() => {
      void fetch(`${API_BASE_URL}/api/user/chat`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(payload),
      }).catch(() => {
        // Ignore transient network errors; localStorage already holds the copy.
      });
    }, 600);
    return () => window.clearTimeout(timer);
  }, [
    authUser,
    authToken,
    isStreaming,
    messages,
    activeItinerary,
    showItineraryPane,
  ]);

  useEffect(() => {
    if (activeTab === "planner") {
      endOfChatRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isStreaming, activeTab]);

  // Fetch lightweight list of curated destinations.
  useEffect(() => {
    let cancelled = false;
    async function loadPlaces() {
      try {
        const res = await fetch(`${API_BASE_URL}/api/places`);
        if (!res.ok) return;
        const data = (await res.json()) as { places?: PlaceSummary[] };
        if (!cancelled && Array.isArray(data.places)) {
          setPlacesList(data.places);
        }
      } catch {
        // Backend may not be running yet.
      }
    }
    void loadPlaces();
    return () => {
      cancelled = true;
    };
  }, []);

  // Restore saved session token & check /?join=CODE invite link.
  useEffect(() => {
    let cancelled = false;

    async function restoreSession() {
      const params = new URLSearchParams(window.location.search);
      const joinParam = params.get("join")?.trim().toUpperCase() || null;
      const savedToken = window.localStorage.getItem("yatra_buddy_auth_token");

      if (!savedToken) {
        await Promise.resolve();
        if (!cancelled) {
          if (joinParam) setPendingJoinCode(joinParam);
          setAuthChecking(false);
        }
        return;
      }

      try {
        const res = await fetch(`${API_BASE_URL}/api/auth/me`, {
          headers: { Authorization: `Bearer ${savedToken}` },
        });
        if (!res.ok) {
          window.localStorage.removeItem("yatra_buddy_auth_token");
          if (!cancelled && joinParam) setPendingJoinCode(joinParam);
          return;
        }
        const data = (await res.json()) as { user?: AuthUser };
        if (!cancelled && data.user) {
          setAuthUser(data.user);
          setAuthToken(savedToken);
          setSavedTrips(loadSavedTrips(data.user.email));
          applyUserChatState(data.user.email);
          void pullUserDataFromServer(data.user, savedToken);
          if (joinParam) {
            setPendingJoinCode(joinParam);
            setActiveTab("split");
          }
        }
      } catch {
        if (!cancelled && joinParam) setPendingJoinCode(joinParam);
      } finally {
        if (!cancelled) setAuthChecking(false);
      }
    }

    void restoreSession();
    return () => {
      cancelled = true;
    };
  }, []);

  function handleAuthenticated(user: AuthUser, token: string) {
    setAuthUser(user);
    setAuthToken(token);
    setSavedTrips(loadSavedTrips(user.email));
    applyUserChatState(user.email);
    window.localStorage.setItem("yatra_buddy_auth_token", token);
    void pullUserDataFromServer(user, token);
    if (pendingJoinCode) {
      setActiveTab("split");
    } else {
      setActiveTab("home");
    }
  }

  function handleJoinCodeConsumed() {
    setPendingJoinCode(null);
    const url = new URL(window.location.href);
    url.searchParams.delete("join");
    window.history.replaceState({}, "", url.toString());
  }

  async function handleLogout() {
    if (authToken) {
      try {
        await fetch(`${API_BASE_URL}/api/auth/logout`, {
          method: "POST",
          headers: { Authorization: `Bearer ${authToken}` },
        });
      } catch {
        // Clear local state regardless of network status.
      }
    }
    setAuthUser(null);
    setAuthToken(null);
    clearWorkspaceState();
    window.localStorage.removeItem("yatra_buddy_auth_token");
  }

  async function selectDestination(id: string, openExplore = true) {
    setSelectedPlaceId(id);
    setAiExploreCity(null);
    setSelectedCircuit(null);
    setLoadingPlace(true);
    if (openExplore) {
      setActiveTab("explore");
    }

    try {
      const res = await fetch(`${API_BASE_URL}/api/places/${id}`);
      if (!res.ok) return;
      const data = (await res.json()) as { place?: PlaceDetail };
      if (data.place) {
        setSelectedPlace(data.place);
      }
    } catch {
      // Quiet fallback if backend is offline.
    } finally {
      setLoadingPlace(false);
    }
  }

  function handleSearchAnyCity(city: string) {
    setAiExploreCity(city);
    setSelectedCircuit(null);
    setSelectedPlace(null);
    setSelectedPlaceId(null);
    setActiveTab("explore");
  }

  function handleSelectCircuit(circuit: MultiCityCircuit) {
    setSelectedCircuit(circuit);
    setAiExploreCity(null);
    setSelectedPlace(null);
    setSelectedPlaceId(null);
    setActiveTab("explore");
  }

  const parsedMessages = useMemo(() => {
    return messages.map((msg) => {
      if (msg.role === "user") {
        return {
          ...msg,
          displayText: msg.content,
          itinerary: null as TripItinerary | null,
          isBuildingPlan: false,
        };
      }
      return { ...msg, ...extractItineraryFromMessage(msg.content) };
    });
  }, [messages]);

  async function sendMessage(
    rawText: string,
    overridePlaceId?: string | null
  ) {
    const text = rawText.trim();
    if (!text || isStreaming) return;

    setError(null);
    setInput("");
    setActiveTab("planner");
    setIsBuilderExpanded(false);

    const placeIdForRequest =
      overridePlaceId !== undefined ? overridePlaceId : selectedPlaceId;
    if (overridePlaceId) {
      void selectDestination(overridePlaceId, false);
    }

    const userMessage: ChatMessage = {
      id: makeId(),
      role: "user",
      content: text,
      createdAt: new Date().toISOString(),
    };

    const assistantId = makeId();
    const assistantPlaceholder: ChatMessage = {
      id: assistantId,
      role: "assistant",
      content: "",
      createdAt: new Date().toISOString(),
    };

    const historyToSend = [...messages, userMessage]
      .filter((m) => m.id !== "welcome")
      .map(({ role, content }) => ({ role, content }));

    setMessages((prev) => [...prev, userMessage, assistantPlaceholder]);
    setIsStreaming(true);

    let fullReply = "";

    try {
      const response = await fetch(`${API_BASE_URL}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: historyToSend,
          selectedDestinationId: placeIdForRequest,
        }),
      });

      if (!response.ok) {
        let friendlyMessage = "Something went wrong. Please try again.";
        try {
          const data = (await response.json()) as { error?: string };
          if (data.error) friendlyMessage = data.error;
        } catch {
          // Keep default friendly message.
        }
        setError(friendlyMessage);
        setMessages((prev) => prev.filter((m) => m.id !== assistantId));
        return;
      }

      const matchedHeader = response.headers.get("X-Matched-Places") || "";
      const firstMatchedId = matchedHeader.split(",").map((s) => s.trim())[0];
      if (firstMatchedId && firstMatchedId !== selectedPlaceId) {
        void selectDestination(firstMatchedId, false);
      }

      if (!response.body) {
        throw new Error("Streaming is not supported in this browser.");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let receivedAny = false;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        if (!chunk) continue;
        if (chunk.trim()) receivedAny = true;
        fullReply += chunk;
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId ? { ...m, content: m.content + chunk } : m
          )
        );
      }

      const tail = decoder.decode();
      if (tail) {
        if (tail.trim()) receivedAny = true;
        fullReply += tail;
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId ? { ...m, content: m.content + tail } : m
          )
        );
      }

      if (!receivedAny) {
        setError("I received an empty reply. Please try asking again.");
        setMessages((prev) => prev.filter((m) => m.id !== assistantId));
        return;
      }

      const finalParsed = extractItineraryFromMessage(fullReply);
      if (finalParsed.itinerary) {
        setActiveItinerary(finalParsed.itinerary);
        setActiveItineraryMsgId(assistantId);
        setShowItineraryPane(true);
      }
    } catch {
      setError(
        `Could not connect to the backend at ${API_BASE_URL}. Make sure it is running (cd backend && npm run dev) and try again.`
      );
      setMessages((prev) => prev.filter((m) => m.id !== assistantId));
    } finally {
      setIsStreaming(false);
      textareaRef.current?.focus();
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void sendMessage(input);
  }

  function handleReset() {
    if (isStreaming) return;
    setMessages([WELCOME_MESSAGE]);
    setActiveItinerary(null);
    setActiveItineraryMsgId(null);
    setShowItineraryPane(false);
    setError(null);
    setInput("");
    setIsBuilderExpanded(true);
    clearChatState(authUser?.email);
    if (authToken) {
      void fetch(`${API_BASE_URL}/api/user/chat`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${authToken}` },
      }).catch(() => {});
    }
  }

  function handleUpdateActiveItinerary(next: TripItinerary) {
    setActiveItinerary(next);
    // Keep the owning chat message JSON in sync so switching back preserves edits.
    if (activeItineraryMsgId) {
      setMessages((prev) =>
        prev.map((m) => {
          if (m.id !== activeItineraryMsgId) return m;
          const replaced = m.content.replace(
            /```itinerary\s*[\s\S]*?```/,
            `\`\`\`itinerary\n${JSON.stringify(next, null, 2)}\n\`\`\``
          );
          return replaced === m.content ? m : { ...m, content: replaced };
        })
      );
    }
  }

  function handleSaveCurrentTrip(itinerary: TripItinerary) {
    if (!authUser) return;
    const next = saveTrip(itinerary, authUser.email);
    setSavedTrips(next);
    if (authToken) {
      void fetch(`${API_BASE_URL}/api/user/trips`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ trips: next }),
      }).catch(() => {});
    }
  }

  function handleDeleteTrip(id: string) {
    if (!authUser) return;
    const next = deleteSavedTrip(id, authUser.email);
    setSavedTrips(next);
    if (authToken) {
      void fetch(`${API_BASE_URL}/api/user/trips`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ trips: next }),
      }).catch(() => {});
    }
  }

  const isCurrentTripSaved = Boolean(
    activeItinerary &&
      savedTrips.some(
        (t) =>
          t.itinerary.title === activeItinerary.title &&
          t.itinerary.destination === activeItinerary.destination
      )
  );

  // Loading & Login gate
  if (authChecking) {
    return (
      <div className="flex h-dvh w-full items-center justify-center">
        <div className="text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/sstm-logo.png"
            alt="SSTM logo"
            width={56}
            height={56}
            className="mx-auto h-14 w-14 rounded-2xl shadow-md animate-pulse"
          />
          <p className="mt-3 text-xs font-medium text-[#3a524c]">
            Loading SSTM...
          </p>
        </div>
      </div>
    );
  }

  if (!authUser || !authToken) {
    return (
      <LoginPage
        apiBaseUrl={API_BASE_URL}
        pendingJoinCode={pendingJoinCode}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  const navItems: Array<{
    id: AppTab;
    label: string;
    icon: typeof Home;
    badge?: number;
  }> = [
    { id: "home", label: "Home", icon: Home },
    { id: "planner", label: "Planner", icon: MessageCircle },
    { id: "explore", label: "Explore", icon: MapPin },
    { id: "split", label: "Split", icon: Users },
    {
      id: "saved",
      label: "Saved",
      icon: Bookmark,
      badge: savedTrips.length > 0 ? savedTrips.length : undefined,
    },
  ];

  return (
    <div className="flex min-h-dvh w-full flex-col text-[#182825]">
      {/* Clean Deep Forest Teal Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-[#255250] bg-[#143737] text-white shadow-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={() => setActiveTab("home")}
            className="flex items-center gap-2.5 text-left"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/sstm-logo.png"
              alt="SSTM logo"
              width={40}
              height={40}
              className="h-10 w-10 shrink-0 rounded-xl shadow-sm"
            />
            <div>
              <h1 className="text-sm font-bold leading-tight tracking-tight text-white sm:text-base">
                SSTM
              </h1>
              <p className="hidden text-[11px] text-[#c7ddd7] sm:block">
                Smart Stay &amp; Travel Mate
              </p>
            </div>
          </button>

          {/* Desktop Navigation Tabs */}
          <nav
            aria-label="Main navigation"
            className="hidden items-center gap-1 rounded-xl bg-white/10 p-1 md:flex"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                    active
                      ? "bg-[#f2efe8] text-[#143737] shadow-xs"
                      : "text-[#d7e8e3] hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  {item.label}
                  {item.badge !== undefined && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                        active
                          ? "bg-[#c85a32] text-white"
                          : "bg-white/20 text-white"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* User Badge & Logout */}
          <div className="flex items-center gap-2">
            <span
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-white"
              title={authUser.email}
            >
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#c85a32] text-[10px] font-bold text-white">
                {authUser.name.charAt(0).toUpperCase()}
              </span>
              <span className="hidden max-w-24 truncate sm:inline">
                {authUser.name.split(" ")[0]}
              </span>
            </span>
            <button
              type="button"
              onClick={() => void handleLogout()}
              aria-label="Log out"
              title="Log out / switch account"
              className="inline-flex items-center gap-1 rounded-lg border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs font-medium text-[#edf5f2] transition hover:border-red-300/60 hover:bg-red-500/30 hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Log out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area (Generous Breathing Room per Tab!) */}
      <main
        className={`flex-1 pb-20 ${
          activeTab === "planner" ? "lg:overflow-hidden lg:pb-0" : "md:pb-8"
        }`}
      >
        {activeTab === "home" && (
          <HomeView
            authUser={authUser}
            places={placesList}
            savedCount={savedTrips.length}
            onSearchCity={handleSearchAnyCity}
            onSelectPlace={(id) => void selectDestination(id, true)}
            onSelectCircuit={handleSelectCircuit}
            onOpenPlanner={() => setActiveTab("planner")}
            onOpenSplit={() => setActiveTab("split")}
            onOpenSaved={() => setActiveTab("saved")}
          />
        )}

        {activeTab === "planner" && (
          <div className="mx-auto flex w-full max-w-7xl flex-col px-4 py-4 sm:px-6 lg:h-[calc(100dvh-65px)] lg:overflow-hidden">
            <div className="no-print mb-3 flex shrink-0 flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-extrabold tracking-tight text-[#182825] sm:text-xl">
                  AI Trip Planner
                </h2>
                <p className="text-xs text-[#475b56]">
                  Each panel scrolls independently — chat on the left, browse
                  your full itinerary on the right.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {activeItinerary && (
                  <button
                    type="button"
                    onClick={() => setShowItineraryPane((p) => !p)}
                    className="rounded-lg border border-[#c7cfc6] bg-[#f2efe8] px-3 py-1.5 text-xs font-semibold text-[#1b4d4d] transition hover:border-[#1b4d4d]"
                  >
                    {showItineraryPane ? "Hide Itinerary" : "Show Itinerary"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleReset}
                  disabled={
                    isStreaming || (messages.length === 1 && !activeItinerary)
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#c7cfc6] bg-[#f2efe8] px-3 py-1.5 text-xs font-semibold text-[#3a524c] transition hover:bg-[#e3e9e4] disabled:opacity-40"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  New chat
                </button>
              </div>
            </div>

            <div
              className={`flex min-h-0 flex-1 flex-col gap-4 lg:flex-row ${
                showItineraryPane && activeItinerary
                  ? "w-full"
                  : "mx-auto w-full max-w-3xl"
              }`}
            >
              {/* LEFT: Independent scrolling Chat panel */}
              <section
                className={`no-print flex min-h-[60dvh] flex-col overflow-hidden rounded-3xl border border-[#c7cfc6] bg-[#f2efe8] shadow-xs lg:h-full lg:min-h-0 ${
                  showItineraryPane && activeItinerary
                    ? "w-full lg:w-[44%] lg:shrink-0"
                    : "w-full flex-1"
                }`}
              >
                <div className="flex-1 space-y-3.5 overflow-y-auto p-4 sm:p-5">
                  <TripBuilderForm
                    places={placesList}
                    defaultDestinationId={selectedPlaceId}
                    disabled={isStreaming}
                    isExpanded={isBuilderExpanded}
                    onToggleExpand={() => setIsBuilderExpanded((p) => !p)}
                    onGenerate={(prompt, placeId) =>
                      void sendMessage(prompt, placeId)
                    }
                  />

                  {parsedMessages.map((message) => {
                    const isUser = message.role === "user";
                    const isEmptyStreaming =
                      !isUser &&
                      isStreaming &&
                      message.displayText.length === 0 &&
                      !message.isBuildingPlan;

                    return (
                      <div
                        key={message.id}
                        className={`flex ${
                          isUser ? "justify-end" : "justify-start"
                        }`}
                      >
                        <div
                          className={`max-w-[90%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                            isUser
                              ? "rounded-br-sm bg-[#1b4d4d] text-white"
                              : "rounded-bl-sm border border-[#d5dbd3] bg-[#eae5db] text-[#182825]"
                          }`}
                        >
                          {!isUser && (
                            <div className="mb-1 flex items-center gap-1 text-[11px] font-bold text-[#c85a32]">
                              <Sparkles
                                className="h-3 w-3"
                                aria-hidden="true"
                              />
                              SSTM
                            </div>
                          )}

                          {isEmptyStreaming ? (
                            <span className="inline-flex items-center gap-1 py-1 text-[#576d67]">
                              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#1b4d4d] [animation-delay:-0.2s]" />
                              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#1b4d4d] [animation-delay:-0.1s]" />
                              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#1b4d4d]" />
                            </span>
                          ) : isUser ? (
                            <div className="whitespace-pre-wrap break-words">
                              {message.displayText}
                            </div>
                          ) : (
                            <div className="chat-markdown break-words">
                              <ReactMarkdown>
                                {message.displayText}
                              </ReactMarkdown>
                            </div>
                          )}

                          {message.isBuildingPlan && (
                            <div className="mt-2.5 flex items-center gap-2 rounded-lg border border-[#9ab5ad] bg-[#d6e6e1] px-3 py-2 text-xs font-medium text-[#143b3b]">
                              <span className="h-2 w-2 animate-pulse rounded-full bg-[#1b4d4d]" />
                              Building itinerary, stays &amp; travel expenses...
                            </div>
                          )}

                          {message.itinerary && (() => {
                            const isActiveCard =
                              activeItineraryMsgId === message.id ||
                              (!activeItineraryMsgId &&
                                activeItinerary?.title ===
                                  message.itinerary.title &&
                                activeItinerary?.destination ===
                                  message.itinerary.destination);
                            return (
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveItinerary(message.itinerary);
                                  setActiveItineraryMsgId(message.id);
                                  setShowItineraryPane(true);
                                }}
                                className={`mt-3 flex w-full items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-left text-xs font-semibold text-white transition ${
                                  isActiveCard && showItineraryPane
                                    ? "bg-[#c85a32] ring-2 ring-[#c85a32]/30"
                                    : "bg-[#1b4d4d] hover:bg-[#c85a32]"
                                }`}
                              >
                                <span className="flex min-w-0 items-center gap-2">
                                  <MapPin
                                    className="h-4 w-4 shrink-0"
                                    aria-hidden="true"
                                  />
                                  <span className="min-w-0">
                                    <span className="block truncate">
                                      {message.itinerary.title}
                                    </span>
                                    <span className="block text-[10px] font-medium text-white/80">
                                      {isActiveCard && showItineraryPane
                                        ? "Viewing on right panel"
                                        : `Open ${message.itinerary.destination} plan, stays & expenses`}
                                    </span>
                                  </span>
                                </span>
                                <ChevronRight
                                  className="h-4 w-4 shrink-0"
                                  aria-hidden="true"
                                />
                              </button>
                            );
                          })()}
                        </div>
                      </div>
                    );
                  })}

                  {error && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-xl border border-red-300 bg-red-100 px-3.5 py-2.5 text-xs text-red-800"
                    >
                      <AlertCircle
                        className="mt-0.5 h-4 w-4 shrink-0 text-red-700"
                        aria-hidden="true"
                      />
                      <span>{error}</span>
                    </div>
                  )}

                  <div ref={endOfChatRef} />
                </div>

                {/* Chat Composer */}
                <div className="border-t border-[#d5dbd3] bg-[#e9e4d9] px-4 py-3">
                  <form onSubmit={handleSubmit} className="flex items-end gap-2">
                    <label htmlFor="chat-input" className="sr-only">
                      Message SSTM
                    </label>
                    <textarea
                      id="chat-input"
                      ref={textareaRef}
                      rows={1}
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          void sendMessage(input);
                        }
                      }}
                      placeholder="Ask for more stay options, edits, or another city..."
                      disabled={isStreaming}
                      className="max-h-28 min-h-[44px] flex-1 resize-none rounded-xl border border-[#c3ccc2] bg-[#f7f5f0] px-4 py-2.5 text-sm text-[#182825] placeholder:text-[#7a8f89] focus:border-[#1b4d4d] focus:outline-none focus:ring-2 focus:ring-[#1b4d4d]/20 disabled:opacity-60"
                    />
                    <button
                      type="submit"
                      disabled={isStreaming || !input.trim()}
                      aria-label="Send message"
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#1b4d4d] text-white transition hover:bg-[#c85a32] active:scale-95 disabled:cursor-not-allowed disabled:bg-[#c7d0ca] disabled:text-[#6f827c]"
                    >
                      <Send className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </form>
                  <p className="mt-1.5 text-center text-[10px] text-[#576d67]">
                    Prices &amp; fares are estimates — always verify before
                    booking. Avoid sharing personal details on the free tier.
                  </p>
                </div>
              </section>

              {/* RIGHT: Independent scrolling Itinerary panel */}
              {showItineraryPane && activeItinerary && (
                <section className="min-w-0 flex-1 pr-1 lg:h-full lg:overflow-y-auto lg:pb-6">
                  <ItineraryCard
                    apiBaseUrl={API_BASE_URL}
                    itinerary={activeItinerary}
                    userEmail={authUser.email}
                    isSaved={isCurrentTripSaved}
                    onSaveTrip={() => handleSaveCurrentTrip(activeItinerary)}
                    onAdjustPlan={(prompt) => void sendMessage(prompt)}
                    onUpdateItinerary={handleUpdateActiveItinerary}
                    onBrowseDestination={() => setActiveTab("home")}
                  />
                </section>
              )}
            </div>
          </div>
        )}

        {activeTab === "explore" && (
          <div className="mx-auto w-full max-w-4xl px-4 py-7 sm:px-6">
            {selectedCircuit ? (
              <CircuitCard
                circuit={selectedCircuit}
                onBack={() => setActiveTab("home")}
                onPlanCircuit={(prompt) => void sendMessage(prompt, null)}
              />
            ) : aiExploreCity ? (
              <AiCityExplorer
                apiBaseUrl={API_BASE_URL}
                cityName={aiExploreCity}
                onBack={() => setActiveTab("home")}
                onPlanCity={(city) =>
                  void sendMessage(
                    `Plan a complete 3-day trip to ${city} with 6 to 8 real named stays (Budget, Mid-Range, Comfort), IRCTC train & bus fare estimates, detailed daily schedule with real cafés, and approximate INR total.`,
                    null
                  )
                }
              />
            ) : loadingPlace ? (
              <div className="rounded-2xl border border-[#c7cfc6] bg-[#f2efe8] p-12 text-center text-sm text-[#475b56]">
                Loading verified stays, weather &amp; map...
              </div>
            ) : selectedPlace ? (
              <div className="space-y-4">
                <button
                  type="button"
                  onClick={() => setActiveTab("home")}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1b4d4d] hover:text-[#c85a32]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  Back to Home
                </button>
                <DestinationCard
                  apiBaseUrl={API_BASE_URL}
                  place={selectedPlace}
                  onAskBuddy={(prompt) => void sendMessage(prompt)}
                />
              </div>
            ) : (
              <div className="rounded-2xl border border-[#c7cfc6] bg-[#f2efe8] p-10 text-center">
                <MapPin
                  className="mx-auto h-8 w-8 text-[#c85a32]"
                  aria-hidden="true"
                />
                <h2 className="mt-3 text-lg font-bold text-[#182825]">
                  Pick a destination to explore
                </h2>
                <p className="mt-1 text-xs text-[#475b56]">
                  Choose one of our 13 curated cities or search any Indian city
                  from the Home page.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab("home")}
                  className="mt-4 rounded-xl bg-[#1b4d4d] px-5 py-2 text-xs font-semibold text-white transition hover:bg-[#c85a32]"
                >
                  Go to Home
                </button>
              </div>
            )}
          </div>
        )}

        {activeTab === "split" && (
          <div className="mx-auto w-full max-w-3xl px-4 py-7 sm:px-6">
            <GroupSplitPanel
              key={authUser.email}
              apiBaseUrl={API_BASE_URL}
              authUser={authUser}
              authToken={authToken}
              savedTrips={savedTrips}
              pendingJoinCode={pendingJoinCode}
              onJoinCodeConsumed={handleJoinCodeConsumed}
              onOpenAuth={() => void handleLogout()}
            />
          </div>
        )}

        {activeTab === "saved" && (
          <SavedTripsView
            trips={savedTrips}
            userEmail={authUser.email}
            onOpenTrip={(entry) => {
              setActiveItinerary(entry.itinerary);
              setActiveItineraryMsgId(null);
              setShowItineraryPane(true);
              setActiveTab("planner");
            }}
            onDeleteTrip={handleDeleteTrip}
            onStartPlanning={() => setActiveTab("planner")}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-30 border-t border-[#255250] bg-[#143737] text-white md:hidden"
      >
        <div className="grid grid-cols-5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative flex flex-col items-center gap-0.5 py-2 text-[10px] font-semibold transition ${
                  active ? "text-[#f4b092]" : "text-[#cfe3dd]"
                }`}
              >
                <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                <span>{item.label}</span>
                {item.badge !== undefined && (
                  <span className="absolute right-3 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#c85a32] px-1 text-[9px] font-bold text-white">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
