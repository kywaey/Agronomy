import type {
  PlaceContext,
  MarketPrice,
  MarketTrendsResponse,
  MarketTrendPoint,
  MarketForecastResponse,
} from "../types/cropMarket";

export type CropRecommendationResponse = {
  recommendations: Array<{
    crop: string;
    season: "Kharif" | "Rabi" | "Zaid";
    projectedHarvestPricePerQuintal: number;
    yieldQuintalsPerAcre: number;
    costPerAcre: number;
    expectedProfitPerAcre: number;
    expectedProfit: number;
    confidence: "low" | "medium" | "high";
    nearbyMarkets: MarketPrice[];
  }>;
};

export async function getCropRecommendations(
  state: string,
  areaAcres = 1
): Promise<CropRecommendationResponse> {
  const response = await fetch("/api/crop-recommendations", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ state, areaAcres }),
  });

  if (!response.ok) {
    throw new Error("Could not calculate crop recommendations");
  }

  return response.json();
}

export async function getPlaceContext(
  latitude: number,
  longitude: number
): Promise<PlaceContext> {
  const response = await fetch("/api/place-context", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ latitude, longitude }),
  });

  const text = await response.text();
  const data = text ? JSON.parse(text) : null;

  if (!response.ok) {
    throw new Error(
      (data as { error?: string })?.error ?? "Could not determine place"
    );
  }

  return data as PlaceContext;
}

export async function getCropMarkets(
  state: string,
  crop: string
): Promise<MarketPrice[]> {
  const response = await fetch("/api/crop-markets", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ state, crop }),
  });

  if (!response.ok) {
    throw new Error("Could not fetch market prices");
  }

  return response.json();
}

export async function getMarketTrends(
  state: string,
  crop: string,
  scope: "state" | "national" = "state"
): Promise<MarketTrendsResponse> {
  const response = await fetch("/api/market-trends", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ state, crop, scope }),
  });

  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error(
        `API server returned non-JSON (HTTP ${response.status}). Make sure "npm run server" is running.`
      );
    }
  }

  if (!response.ok) {
    throw new Error(
      (data as { error?: string })?.error ??
        `Could not load live market prices (HTTP ${response.status})`
    );
  }

  return data as MarketTrendsResponse;
}

function getAppLang(): string {
  try {
    const raw = localStorage.getItem("agronomy_lang") || "en";
    const code = raw.toLowerCase().slice(0, 2);
    return code === "hi" || code === "bn" ? code : "en";
  } catch {
    return "en";
  }
}

export async function getMarketForecast(params: {
  state: string;
  commodity: string;
  horizonDays: number;
  history: MarketTrendPoint[];
  stats: MarketTrendsResponse["stats"];
}): Promise<MarketForecastResponse> {
  const language = getAppLang();
  const response = await fetch("/api/market-forecast", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-App-Language": language,
    },
    body: JSON.stringify({ ...params, language }),
  });

  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error(
        `Forecast API returned non-JSON (HTTP ${response.status}).`
      );
    }
  }

  if (!response.ok) {
    throw new Error(
      (data as { error?: string })?.error ??
        `Could not generate forecast (HTTP ${response.status})`
    );
  }

  return data as MarketForecastResponse;
}

export async function getMostSuccessfulCrop(
  state: string
): Promise<import("../types/cropMarket").MostSuccessfulCropResponse> {
  const language = getAppLang();
  const response = await fetch("/api/most-successful-crop", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-App-Language": language,
    },
    body: JSON.stringify({ state, language }),
  });

  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error(
        `API server returned non-JSON (HTTP ${response.status}). Make sure "npm run server" is running.`
      );
    }
  }

  if (!response.ok) {
    throw new Error(
      (data as { error?: string })?.error ??
        `Could not calculate most successful crop (HTTP ${response.status})`
    );
  }

  return data as import("../types/cropMarket").MostSuccessfulCropResponse;
}
