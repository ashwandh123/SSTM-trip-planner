export interface TravelFareRow {
  mode: string;
  approxPerPersonINR: string;
  approxGroupINR?: string;
  note: string;
  verifyType: "irctc" | "redbus" | "flight";
}

/**
 * Standard approximate Indian Railways / Bus fare bands (per person, one-way)
 * by rough distance tier — clearly labeled as estimates because IRCTC does not
 * provide a free public live-fare API.
 */
export const GENERAL_IRCTC_FARE_BANDS: TravelFareRow[] = [
  {
    mode: "Train — Second Sitting (2S)",
    approxPerPersonINR: "₹120–₹280",
    note: "Short intercity routes (~150–350 km). Verify live fare on IRCTC.",
    verifyType: "irctc",
  },
  {
    mode: "Train — Sleeper (SL)",
    approxPerPersonINR: "₹220–₹650",
    note: "Budget overnight / long-distance (300–1,000 km). Estimate only.",
    verifyType: "irctc",
  },
  {
    mode: "Train — AC 3 Tier (3A)",
    approxPerPersonINR: "₹600–₹1,800",
    note: "Popular AC option for families & groups. Verify live fare on IRCTC.",
    verifyType: "irctc",
  },
  {
    mode: "Train — AC 2 Tier (2A)",
    approxPerPersonINR: "₹950–₹2,600",
    note: "More spacious AC berths. Exact fare varies by train & dynamic pricing.",
    verifyType: "irctc",
  },
  {
    mode: "Train — Chair Car (CC) / Vande Bharat",
    approxPerPersonINR: "₹450–₹1,650",
    note: "Fast daytime routes (where available). Check IRCTC for train availability.",
    verifyType: "irctc",
  },
  {
    mode: "Bus — AC Seater / Volvo Sleeper",
    approxPerPersonINR: "₹350–₹1,600",
    note: "Surges on weekends & holidays. Verify live seats on RedBus / SETC / KSRTC.",
    verifyType: "redbus",
  },
];
