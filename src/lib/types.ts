export type ChatRole = "user" | "assistant";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  role: ChatRole;
  content: string;
  createdAt: string;
}

export interface PlaceSummary {
  id: string;
  name: string;
  state: string;
  tagline: string;
  accent: string;
  bestMonths: string;
  idealDays: string;
  tags: string[];
  minBudgetNightlyINR: number;
}

export interface PlaceHighlight {
  name: string;
  category: string;
  lat: number;
  lng: number;
  approxEntryINR: string;
  shortNote: string;
}

export interface RecommendedStay {
  name: string;
  tier: string;
  area: string;
  address?: string;
  approxNightlyINR: string;
  groupEstimate?: string;
  minINR?: number;
  maxINR?: number;
  note: string;
}

export interface FoodSpot {
  name: string;
  specialty: string;
  approxMealINR: string;
}

export interface TravelExpenses {
  trainNote: string;
  busNote: string;
  flightNote: string;
  dailyFoodEst: string;
}

export interface PlaceDetail {
  id: string;
  name: string;
  state: string;
  tagline: string;
  accent: string;
  lat: number;
  lng: number;
  bestMonths: string;
  idealDays: string;
  tags: string[];
  highlights: PlaceHighlight[];
  recommendedStays: RecommendedStay[];
  foodAndCafes: FoodSpot[];
  localTransport: {
    mode: string;
    approxDailyINR: string;
    tip: string;
  };
  travelExpenses?: TravelExpenses;
  intercityNote: string;
}

export interface ItinerarySpot {
  timeSlot?: string;
  name: string;
  note?: string;
  approxCostINR?: string;
  lat?: number;
  lng?: number;
}

export interface ItineraryDay {
  day: number;
  title: string;
  spots: ItinerarySpot[];
  foodTip?: string;
  approxDayCostINR?: string;
}

export interface TravelFareItem {
  mode: string;
  approxPerPersonINR: string;
  approxGroupINR?: string;
  note?: string;
}

export interface TripItinerary {
  destination: string;
  destinationId: string | null;
  title: string;
  summary: string;
  daysCount?: number;
  groupLabel?: string;
  travelWhen?: string;
  fromSampleData?: boolean;
  totalApproxINR?: string;
  stays: RecommendedStay[];
  travelFares?: TravelFareItem[];
  costBreakdown?: {
    intercityTravel?: string;
    stays?: string;
    food?: string;
    localTransport?: string;
    activities?: string;
  };
  days: ItineraryDay[];
  verifyReminder?: string;
}

export interface GroupExpense {
  id: string;
  title: string;
  amount: number;
  paidBy: string;
  addedBy?: string;
  splitBetween: string[];
  splitMode?: "equal" | "exact" | "shares";
  splitShares?: Record<string, number>;
  category: string;
  note?: string;
  createdAt: string;
}

export interface GroupMemberProfile {
  userId: string;
  name: string;
  email: string;
  upiId?: string;
}

export interface GroupSettledPayment {
  id: string;
  from: string;
  to: string;
  amount: number;
  recordedBy: string;
  createdAt: string;
}

export interface GroupBalance {
  name: string;
  paid: number;
  share: number;
  net: number;
}

export interface GroupSettlement {
  from: string;
  to: string;
  amount: number;
}

export interface TripGroup {
  code: string;
  name: string;
  ownerUserId?: string;
  createdBy: string;
  budgetTargetINR?: number | null;
  members: string[];
  memberProfiles?: GroupMemberProfile[];
  expenses: GroupExpense[];
  settledPayments?: GroupSettledPayment[];
  createdAt: string;
  summary: {
    totalSpent: number;
    perPersonAverage: number;
    balances: GroupBalance[];
    settlements: GroupSettlement[];
  };
}

export interface AiDiscoverResult {
  destination: string;
  overview: string;
  stays: RecommendedStay[];
  hiddenGems: Array<{
    name: string;
    category: string;
    approxEntryINR: string;
    shortNote: string;
  }>;
  cafesAndFood: FoodSpot[];
  disclaimer: string;
  usedSearchGrounding?: boolean;
  groundingSources?: Array<{ title: string; url: string }>;
}
