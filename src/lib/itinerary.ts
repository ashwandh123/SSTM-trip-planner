import type { TripItinerary } from "./types";

const ITINERARY_BLOCK_REGEX = /```itinerary\s*([\s\S]*?)```/i;
const PARTIAL_BLOCK_REGEX = /```itinerary[\s\S]*$/i;

/**
 * Splits a streamed assistant message into:
 * - clean display markdown (with the raw ```itinerary JSON block hidden)
 * - parsed structured TripItinerary (once the block finishes streaming)
 * - isBuildingPlan flag while the JSON block is actively streaming
 */
export function extractItineraryFromMessage(raw: string): {
  displayText: string;
  itinerary: TripItinerary | null;
  isBuildingPlan: boolean;
} {
  const fullMatch = raw.match(ITINERARY_BLOCK_REGEX);
  if (fullMatch) {
    const displayText = raw.replace(ITINERARY_BLOCK_REGEX, "").trim();
    try {
      const parsed = JSON.parse(fullMatch[1].trim()) as Partial<TripItinerary>;
      if (parsed && parsed.destination && Array.isArray(parsed.days)) {
        const itinerary: TripItinerary = {
          destination: parsed.destination,
          destinationId: parsed.destinationId ?? null,
          title: parsed.title || `${parsed.destination} Trip Plan`,
          summary: parsed.summary || "",
          daysCount: parsed.daysCount ?? parsed.days.length,
          groupLabel: parsed.groupLabel,
          travelWhen: parsed.travelWhen,
          fromSampleData: Boolean(parsed.fromSampleData),
          totalApproxINR: parsed.totalApproxINR,
          stays: Array.isArray(parsed.stays) ? parsed.stays : [],
          travelFares: Array.isArray(parsed.travelFares)
            ? parsed.travelFares
            : [],
          costBreakdown: parsed.costBreakdown,
          days: parsed.days,
          verifyReminder:
            parsed.verifyReminder ||
            "All stay rates, fares, and timings are approximate estimates — please verify on official sites before booking.",
        };
        return { displayText, itinerary, isBuildingPlan: false };
      }
    } catch {
      return { displayText, itinerary: null, isBuildingPlan: false };
    }
    return { displayText, itinerary: null, isBuildingPlan: false };
  }

  if (PARTIAL_BLOCK_REGEX.test(raw)) {
    const displayText = raw.replace(PARTIAL_BLOCK_REGEX, "").trim();
    return { displayText, itinerary: null, isBuildingPlan: true };
  }

  return { displayText: raw, itinerary: null, isBuildingPlan: false };
}

export function buildExactMapUrl(
  name: string,
  addressOrArea: string,
  city: string
): string {
  const query = addressOrArea
    ? `${name}, ${addressOrArea}`
    : `${name}, ${city}, India`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    query
  )}`;
}

export function buildPriceCheckUrl(stayName: string, city: string): string {
  return `https://www.google.com/search?q=${encodeURIComponent(
    `${stayName} ${city} room price`
  )}`;
}

export function buildIrctcUrl(): string {
  return "https://www.irctc.co.in/nget/train-search";
}

export function buildRedbusUrl(city: string): string {
  return `https://www.redbus.in/bus-tickets/${city.toLowerCase().trim()}`;
}

export function buildItineraryShareText(itinerary: TripItinerary): string {
  const lines: string[] = [];
  lines.push(`*${itinerary.title}*`);
  if (itinerary.summary) lines.push(itinerary.summary);
  if (itinerary.totalApproxINR) {
    lines.push(`Total Est. Budget: ${itinerary.totalApproxINR}`);
  }
  lines.push("");

  if (itinerary.stays.length > 0) {
    lines.push("*Recommended Stays:*");
    itinerary.stays.slice(0, 6).forEach((s) => {
      lines.push(
        `- [${s.tier}] ${s.name} (${s.area}) — ${s.approxNightlyINR}`
      );
    });
    lines.push("");
  }

  lines.push("*Day-by-Day Plan:*");
  itinerary.days.forEach((d) => {
    lines.push(
      `\n*Day ${d.day}: ${d.title}*${
        d.approxDayCostINR ? ` (${d.approxDayCostINR})` : ""
      }`
    );
    d.spots.forEach((sp) => {
      const slot = sp.timeSlot ? `[${sp.timeSlot}] ` : "";
      const cost = sp.approxCostINR ? ` — ${sp.approxCostINR}` : "";
      lines.push(`  • ${slot}${sp.name}${cost}`);
    });
    if (d.foodTip) lines.push(`  Food: ${d.foodTip}`);
  });

  lines.push("");
  lines.push(
    itinerary.verifyReminder ||
      "Estimates only — verify live prices, timings & availability before booking."
  );
  lines.push("Planned with SSTM — Smart Stay & Travel Mate");
  return lines.join("\n");
}
