"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  BedDouble,
  Compass,
  ExternalLink,
  Globe,
  MapPin,
  RefreshCw,
  Sparkles,
  Utensils,
} from "lucide-react";
import type { AiDiscoverResult } from "@/lib/types";
import { buildExactMapUrl, buildPriceCheckUrl } from "@/lib/itinerary";

interface AiDiscoverSectionProps {
  apiBaseUrl: string;
  destination: string;
  excludeNames?: string[];
  autoLoad?: boolean;
  onPlanCity?: (city: string) => void;
}

const FOCUS_OPTIONS = [
  "All vibes & best mix",
  "Budget hostels & pocket-friendly stays",
  "Boutique & aesthetic stays",
  "Family-friendly hotels & resorts",
  "Hidden gems & offbeat spots",
  "Cafés, street food & local cuisine",
];

function tierBadgeClass(tier: string): string {
  const t = tier.toLowerCase();
  if (t.includes("budget")) {
    return "bg-emerald-100 text-emerald-800 border-emerald-300";
  }
  if (t.includes("mid")) {
    return "bg-[#d6e6e1] text-[#1b4d4d] border-[#9ab5ad]";
  }
  return "bg-[#e3e9e4] text-[#3a524c] border-[#aeb9ae]";
}

export default function AiDiscoverSection({
  apiBaseUrl,
  destination,
  excludeNames = [],
  autoLoad = false,
  onPlanCity,
}: AiDiscoverSectionProps) {
  const [focus, setFocus] = useState(FOCUS_OPTIONS[0]);
  const [result, setResult] = useState<AiDiscoverResult | null>(null);
  const [seenNames, setSeenNames] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stayTierFilter, setStayTierFilter] = useState<
    "all" | "budget" | "mid" | "comfort"
  >("all");
  const autoLoadedForRef = useRef<string | null>(null);

  async function runDiscover(isLoadMore = false, overrideFocus?: string) {
    if (!destination.trim() || loading) return;
    setLoading(true);
    setError(null);

    const combinedExclude = Array.from(
      new Set([
        ...excludeNames,
        ...(isLoadMore ? seenNames : []),
      ])
    );

    try {
      const res = await fetch(`${apiBaseUrl}/api/discover`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          destination: destination.trim(),
          focus: overrideFocus || focus,
          excludeNames: combinedExclude,
        }),
      });
      const data = (await res.json()) as AiDiscoverResult & { error?: string };
      if (!res.ok || !Array.isArray(data.stays)) {
        setError(data.error || "Could not fetch AI suggestions.");
        return;
      }

      if (isLoadMore && result) {
        setResult({
          ...data,
          stays: [...result.stays, ...data.stays],
          hiddenGems: [...result.hiddenGems, ...data.hiddenGems],
          cafesAndFood: [...result.cafesAndFood, ...data.cafesAndFood],
          groundingSources:
            data.groundingSources && data.groundingSources.length > 0
              ? data.groundingSources
              : result.groundingSources,
          usedSearchGrounding:
            data.usedSearchGrounding || result.usedSearchGrounding,
        });
      } else {
        setResult(data);
      }

      const newlyAddedNames = [
        ...data.stays.map((s) => s.name),
        ...data.hiddenGems.map((g) => g.name),
        ...data.cafesAndFood.map((c) => c.name),
      ];
      setSeenNames((prev) => Array.from(new Set([...prev, ...newlyAddedNames])));
    } catch {
      setError(
        `Could not reach backend at ${apiBaseUrl}. Make sure it is running.`
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const cleanCity = destination.trim();
    if (!autoLoad || !cleanCity) return;
    // Prevent React Strict Mode double-firing the free-tier Gemini API call.
    if (autoLoadedForRef.current === cleanCity.toLowerCase()) return;
    autoLoadedForRef.current = cleanCity.toLowerCase();

    let active = true;
    const controller = new AbortController();

    async function loadInitial() {
      try {
        const res = await fetch(`${apiBaseUrl}/api/discover`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            destination: cleanCity,
            focus: FOCUS_OPTIONS[0],
            excludeNames,
          }),
        });
        const data = (await res.json()) as AiDiscoverResult & {
          error?: string;
        };
        if (!active) return;
        if (!res.ok || !Array.isArray(data.stays)) {
          setError(data.error || "Could not fetch AI suggestions.");
          return;
        }
        setResult(data);
        setSeenNames([
          ...data.stays.map((s) => s.name),
          ...data.hiddenGems.map((g) => g.name),
          ...data.cafesAndFood.map((c) => c.name),
        ]);
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        if (active) {
          setError(
            `Could not reach backend at ${apiBaseUrl}. Make sure it is running.`
          );
        }
      }
    }

    void loadInitial();
    return () => {
      active = false;
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoLoad, destination, apiBaseUrl]);

  const filteredStays = (result?.stays || []).filter((stay) => {
    if (stayTierFilter === "all") return true;
    const t = stay.tier.toLowerCase();
    if (stayTierFilter === "budget") return t.includes("budget");
    if (stayTierFilter === "mid") return t.includes("mid");
    return t.includes("comfort") || t.includes("lux");
  });

  return (
    <section className="space-y-3 rounded-2xl border border-[#a8bfb8] bg-gradient-to-b from-[#e2ece7] to-[#f2efe8] p-4 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-1.5 text-sm font-bold text-[#182825]">
            <Sparkles className="h-4 w-4 text-[#c85a32]" aria-hidden="true" />
            Discover More with AI — {destination}
          </h3>
          <p className="mt-0.5 text-[11px] text-[#576d67]">
            Go beyond our sample list — Gemini searches &amp; generates fresh
            stays, hidden gems, and cafés for {destination}.
          </p>
        </div>

        {result?.usedSearchGrounding && (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 border border-emerald-300">
            <Globe className="h-3 w-3" aria-hidden="true" />
            Live Search Grounded
          </span>
        )}
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-2">
        <select
          value={focus}
          onChange={(e) => setFocus(e.target.value)}
          aria-label="Choose vibe or focus for AI suggestions"
          className="h-9 min-w-[180px] flex-1 rounded-lg border border-[#c7cfc6] bg-[#f2efe8] px-2.5 text-xs font-medium text-[#182825] focus:border-[#1b4d4d] focus:outline-none focus:ring-2 focus:ring-[#1b4d4d]/20"
        >
          {FOCUS_OPTIONS.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => void runDiscover(false)}
          disabled={loading}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1b4d4d] px-3.5 text-xs font-semibold text-white transition hover:bg-[#143b3b] disabled:opacity-50"
        >
          {loading ? (
            <RefreshCw className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          {loading
            ? "Finding places..."
            : result
            ? "Refresh AI Picks"
            : "Find More with AI"}
        </button>

        {result && (
          <button
            type="button"
            onClick={() => void runDiscover(true)}
            disabled={loading}
            className="inline-flex h-9 items-center gap-1 rounded-lg border border-[#c7cfc6] bg-[#f2efe8] px-3 text-xs font-semibold text-[#3a524c] transition hover:border-[#1b4d4d]/60 hover:text-[#1b4d4d] disabled:opacity-50"
          >
            + More Different Places
          </button>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-red-300 bg-red-100 px-3 py-2 text-xs text-red-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {loading && !result && (
        <div className="space-y-2">
          <div className="h-16 animate-pulse rounded-xl bg-[#e3e9e4]" />
          <div className="h-16 animate-pulse rounded-xl bg-[#e3e9e4]" />
          <div className="h-16 animate-pulse rounded-xl bg-[#e3e9e4]" />
        </div>
      )}

      {result && (
        <div className="space-y-4 pt-1">
          {result.overview && (
            <p className="rounded-xl bg-[#e7e2d7] px-3 py-2 text-xs leading-relaxed text-[#3a524c]">
              {result.overview}
            </p>
          )}

          {/* AI Stay Recommendations */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="flex items-center gap-1.5 text-xs font-bold text-[#182825]">
                <BedDouble
                  className="h-3.5 w-3.5 text-[#c85a32]"
                  aria-hidden="true"
                />
                AI Suggested Stays ({result.stays.length})
              </h4>

              <div className="flex gap-1 rounded-lg border border-[#c7cfc6] bg-[#f2efe8] p-0.5">
                {(
                  [
                    { id: "all", label: "All" },
                    { id: "budget", label: "Budget" },
                    { id: "mid", label: "Mid" },
                    { id: "comfort", label: "Comfort" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStayTierFilter(tab.id)}
                    className={`rounded-md px-2 py-0.5 text-[10px] font-semibold transition ${
                      stayTierFilter === tab.id
                        ? "bg-[#1b4d4d] text-white"
                        : "text-[#576d67] hover:bg-[#e3e9e4]"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-2.5">
              {filteredStays.map((stay, idx) => (
                <div
                  key={`${stay.name}-${idx}`}
                  className="rounded-xl border border-[#c7cfc6] bg-[#f2efe8] p-3.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${tierBadgeClass(
                            stay.tier
                          )}`}
                        >
                          {stay.tier}
                        </span>
                        <span className="rounded-full bg-[#d6e6e1] px-2 py-0.5 text-[10px] font-semibold text-[#1b4d4d]">
                          AI Pick
                        </span>
                        <span className="text-[11px] text-[#576d67]">
                          {stay.area}
                        </span>
                      </div>
                      <h5 className="mt-1 text-sm font-semibold text-[#182825]">
                        {stay.name}
                      </h5>
                    </div>
                    <div className="shrink-0 rounded-lg border border-[#a8bfb8] bg-[#d6e6e1] px-2 py-1 text-right">
                      <div className="text-[11px] font-bold text-[#1b4d4d]">
                        {stay.approxNightlyINR}
                      </div>
                      <div className="text-[9px] text-[#c85a32]">verify rate</div>
                    </div>
                  </div>
                  <p className="mt-1.5 text-[11px] text-[#576d67]">
                    {stay.note}
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <a
                      href={buildExactMapUrl(stay.name, stay.area, destination)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg bg-[#1b4d4d] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#1b4d4d]"
                    >
                      <MapPin className="h-3 w-3" aria-hidden="true" />
                      Exact Location
                      <ExternalLink className="h-2.5 w-2.5 opacity-80" aria-hidden="true" />
                    </a>
                    <a
                      href={buildPriceCheckUrl(stay.name, destination)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-[#c7cfc6] bg-[#f2efe8] px-2.5 py-1 text-[11px] font-semibold text-[#3a524c] hover:border-[#1b4d4d]/60 hover:text-[#1b4d4d]"
                    >
                      Check Live Price
                      <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Hidden Gems */}
          {result.hiddenGems.length > 0 && (
            <div className="space-y-2">
              <h4 className="flex items-center gap-1.5 text-xs font-bold text-[#182825]">
                <Compass
                  className="h-3.5 w-3.5 text-[#c85a32]"
                  aria-hidden="true"
                />
                Hidden Gems &amp; Experiences ({result.hiddenGems.length})
              </h4>
              <div className="grid gap-2 sm:grid-cols-2">
                {result.hiddenGems.map((gem, idx) => (
                  <div
                    key={`${gem.name}-${idx}`}
                    className="rounded-xl border border-[#c7cfc6] bg-[#f2efe8] p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#182825]">
                        {gem.name}
                      </span>
                      <span className="shrink-0 rounded bg-[#e3e9e4] px-1.5 py-0.5 text-[10px] font-medium text-[#576d67]">
                        {gem.category}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-[#576d67]">
                      {gem.shortNote}
                    </p>
                    <div className="mt-1.5 flex items-center justify-between text-[11px]">
                      <span className="font-medium text-[#263c37]">
                        {gem.approxEntryINR}
                      </span>
                      <a
                        href={buildExactMapUrl(gem.name, destination, destination)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold text-[#c85a32] hover:underline"
                      >
                        Maps →
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Cafés & Local Food */}
          {result.cafesAndFood.length > 0 && (
            <div className="space-y-2">
              <h4 className="flex items-center gap-1.5 text-xs font-bold text-[#182825]">
                <Utensils
                  className="h-3.5 w-3.5 text-[#c85a32]"
                  aria-hidden="true"
                />
                Cafés &amp; Local Food Picks ({result.cafesAndFood.length})
              </h4>
              <div className="divide-y divide-[#d8ddd6] rounded-xl border border-[#c7cfc6] bg-[#f2efe8] px-3">
                {result.cafesAndFood.map((food, idx) => (
                  <div
                    key={`${food.name}-${idx}`}
                    className="flex items-center justify-between gap-2 py-2 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-[#182825]">
                        {food.name}
                      </div>
                      <div className="text-[11px] text-[#576d67]">
                        {food.specialty}
                      </div>
                    </div>
                    <span className="shrink-0 rounded-md bg-[#e3e9e4] px-2 py-0.5 text-[11px] font-semibold text-[#263c37]">
                      {food.approxMealINR}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Grounding Sources (when Google Search grounding was used) */}
          {result.groundingSources && result.groundingSources.length > 0 && (
            <div className="rounded-xl bg-[#e7e2d7] px-3 py-2">
              <div className="text-[10px] font-semibold uppercase tracking-wide text-[#576d67]">
                Web Sources
              </div>
              <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
                {result.groundingSources.map((src) => (
                  <a
                    key={src.url}
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[10px] font-medium text-[#c85a32] hover:underline"
                  >
                    {src.title}
                    <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
                  </a>
                ))}
              </div>
            </div>
          )}

          {onPlanCity && (
            <button
              type="button"
              onClick={() => onPlanCity(destination)}
              className="w-full rounded-xl bg-[#1b4d4d] py-2 text-xs font-semibold text-white transition hover:bg-[#1b4d4d]"
            >
              Build Full Day-by-Day Itinerary for {destination}
            </button>
          )}

          <p className="text-[10px] text-[#576d67]">{result.disclaimer}</p>
        </div>
      )}
    </section>
  );
}
