export type PlaceContext = {
  city: string | null;
  district: string | null;
  state: string | null;
};

export type MarketPrice = {
  market: string;
  district?: string;
  state?: string;
  commodity?: string;
  variety?: string;
  minPrice?: number | null;
  maxPrice?: number | null;
  modalPrice: number;
  updatedAt: string;
};

export type MarketTrendPoint = {
  label: string;
  date: string;
  minPrice: number;
  modalPrice: number;
  maxPrice: number;
  recordCount: number;
};

export type MarketForecastPoint = {
  date: string;
  label: string;
  predictedModal: number;
  low: number;
  high: number;
};

export type MarketForecastResponse = {
  source: "gemini";
  commodity: string;
  state: string;
  horizonDays: number;
  trendDirection: "rising" | "stable" | "falling";
  confidence: "low" | "medium" | "high";
  summary: string;
  reasons: string[];
  forecast: MarketForecastPoint[];
  generatedAt: string;
};

export type MarketTrendsResponse = {
  source: "data.gov.in";
  commodity: string;
  stateRequested: string;
  scopeUsed: "state" | "national";
  totalRecords: number;
  datasetTotal?: number;
  latestDate?: string | null;
  fetchedAt: string;
  chartMode: "timeseries" | "mandis";
  stats: {
    currentModalPrice: number;
    avgModalPrice: number;
    minPrice: number;
    maxPrice: number;
    spreadPct: number;
    bestMandi: MarketPrice;
  } | null;
  timeSeries: MarketTrendPoint[];
  markets: MarketPrice[];
  availableCommodities: Array<{ name: string; count: number }>;
};

export type CropRecommendation = {
  crop: string;
  season: "Kharif" | "Rabi" | "Zaid";
  projectedHarvestPricePerQuintal: number;
  yieldQuintalsPerAcre: number;
  costPerAcre: number;
  expectedProfitPerAcre: number;
  expectedProfit: number;
  confidence: "low" | "medium" | "high";
  nearbyMarkets: MarketPrice[];
};

export type CultivationCostBreakdown = {
  seedsAndPlanting: number;
  fertilizersAndNutrients: number;
  irrigationAndPower: number;
  pesticidesAndWeeding: number;
  laborAndHarvesting: number;
  durationAndHolding: number;
};

export type MostSuccessfulCropEntry = {
  crop: string;
  season: string;
  durationDays: number;
  dataSource: "live" | "ai-estimated";
  liveModalPricePerQuintal: number | null;
  projectedHarvestPricePerQuintal: number;
  estimatedYieldQuintalsPerHectare: number;
  estimatedCultivationCostPerHectare: number;
  costBreakdown: CultivationCostBreakdown;
  projectedRevenuePerHectare: number;
  projectedProfitPerHectare: number;
  profitPerDayPerHectare: number;
  roiPct: number;
  confidence: "low" | "medium" | "high";
  reasoning: string;
};

export type MostSuccessfulCropResponse = {
  source: "gemini";
  state: string;
  date: string;
  season: string;
  winner: MostSuccessfulCropEntry;
  rankings: MostSuccessfulCropEntry[];
  explanation: string;
  assumptions: string[];
  generatedAt: string;
};
