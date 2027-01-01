import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { CROP_PROFILES, calculateProfit } from "./cropProfits";

const MARKET_API_KEY = process.env.MARKET_API_KEY;
const MARKET_RESOURCE_ID = process.env.MARKET_RESOURCE_ID;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

const recommendationCache = new Map<
  string,
  { expiresAt: number; data: unknown }
>();

type NormalizedMarketRecord = {
  market: string;
  district: string;
  state: string;
  commodity: string;
  variety: string;
  minPrice: number | null;
  maxPrice: number | null;
  modalPrice: number;
  updatedAt: string;
  timestamp: number;
};

// Per-query cache so server-filtered data.gov.in requests are instant on repeat views
const marketQueryCache = new Map<
  string,
  {
    expiresAt: number;
    fetchedAt: string;
    records: NormalizedMarketRecord[];
    datasetTotal: number;
  }
>();

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(self), geolocation=(self)");
  next();
});
app.use(express.json({ limit: "15mb" }));

const genAI = GEMINI_API_KEY ? new GoogleGenerativeAI(GEMINI_API_KEY) : null;

const LANGUAGE_NAMES: Record<string, string> = {
  en: "English",
  hi: "Hindi (हिन्दी, Devanagari script)",
  bn: "Bengali (বাংলা, Bengali script)",
};

function getRequestLanguage(req: express.Request): { code: string; name: string } {
  const rawBodyLang = (req.body as { language?: string } | undefined)?.language;
  const rawHeader = req.headers["x-app-language"];
  const candidate = String(rawBodyLang || rawHeader || "en")
    .trim()
    .toLowerCase()
    .slice(0, 2);
  const code = candidate === "hi" || candidate === "bn" ? candidate : "en";
  return { code, name: LANGUAGE_NAMES[code] };
}

function languageDirective(req: express.Request): string {
  const { code, name } = getRequestLanguage(req);
  if (code === "en") return "";
  return `\n\nLANGUAGE REQUIREMENT: Write ALL human-readable text values (titles, summaries, explanations, notes, tips, reasons, descriptions, steps, soil labels, moisture/salinity/severity descriptions, and recommendations) strictly in ${name}. Keep JSON keys, enum values ("Scheduled"/"Paused", "Fertilizing"/"Weeding"/"Spraying", "rising"/"falling"/"stable", "low"/"medium"/"high", "Low"/"Moderate"/"High"), ISO dates (YYYY-MM-DD), scientific Latin names, numbers, and ₹ currency codes unchanged.`;
}

app.post("/api/translate-json", async (req, res) => {
  const { payload } = req.body as { payload?: unknown; language?: string };
  if (payload === undefined || payload === null) {
    return res.status(400).json({ error: "payload is required" });
  }
  if (!genAI) {
    return res.json({ translated: payload, isDemo: true });
  }

  const { name } = getRequestLanguage(req);
  try {
    const model = genAI.getGenerativeModel({
      model: "gemini-3.5-flash-lite",
      generationConfig: { responseMimeType: "application/json" },
    });
    const prompt = `Translate all human-readable string values in the following JSON object into ${name}.

STRICT RULES:
- Preserve the EXACT JSON structure and ALL object keys unchanged.
- Do NOT change any numbers, booleans, nulls, ISO dates (YYYY-MM-DD), URLs, or ₹ currency symbols.
- Do NOT translate enum tokens used by code: "Scheduled", "Paused", "Fertilizing", "Weeding", "Spraying", "rising", "falling", "stable", "low", "medium", "high", "Low", "Moderate", "High".
- Do NOT translate Latin scientific names (e.g., Alternaria solani, Spodoptera frugiperda).
- Translate every other human-readable phrase/sentence/title/note/tip/reason/label strictly into ${name}.
- Return ONLY the valid translated JSON object.

Input JSON:
${JSON.stringify(payload)}`;

    const result = await model.generateContent(prompt);
    const translated = JSON.parse(result.response.text().trim());
    return res.json({ translated, isDemo: false });
  } catch (error) {
    console.error("Translate JSON error:", error);
    return res.json({ translated: payload, isDemo: true });
  }
});

app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    aiConfigured: Boolean(genAI),
    marketApiConfigured: Boolean(MARKET_API_KEY && MARKET_RESOURCE_ID),
  });
});

function normalizeNumber(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value !== "string") return null;
  const parsed = Number(value.replace(/,/g, "").trim());
  return Number.isFinite(parsed) ? parsed : null;
}

function findValue(
  record: Record<string, unknown>,
  candidates: string[]
): unknown {
  const entries = Object.entries(record);
  for (const candidate of candidates) {
    const normalizedCandidate = candidate
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");
    const match = entries.find(([key]) =>
      key
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "")
        .includes(normalizedCandidate)
    );
    if (match) return match[1];
  }
  return null;
}

function parseMarketDate(value: string): number {
  const ddmmyyyy = value.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (ddmmyyyy) {
    const [, day, month, year] = ddmmyyyy;
    return new Date(Number(year), Number(month) - 1, Number(day)).getTime();
  }
  const timestamp = new Date(value).getTime();
  return Number.isNaN(timestamp) ? 0 : timestamp;
}

function buildCropAliases(crop: string): string[] {
  const q = crop.trim().toLowerCase();
  if (!q) return [];
  const profileMatch = CROP_PROFILES.find(
    (p) =>
      p.crop.toLowerCase() === q ||
      p.harvestAlias.some((a) => a.toLowerCase() === q)
  );
  if (profileMatch) {
    return Array.from(
      new Set([
        profileMatch.crop.toLowerCase(),
        ...profileMatch.harvestAlias.map((a) => a.toLowerCase()),
      ])
    );
  }
  if (q.includes("paddy") || q.includes("rice")) return ["paddy", "dhan", "rice"];
  if (q.includes("wheat")) return ["wheat", "gehu"];
  if (q.includes("chickpea") || q.includes("chana") || q.includes("gram")) {
    return ["gram", "chana", "bengal gram", "chickpea"];
  }
  if (q.includes("tur") || q.includes("arhar") || q.includes("pigeon")) {
    return ["tur", "arhar", "red gram", "pigeon pea"];
  }
  if (q.includes("moong")) return ["moong", "green gram"];
  if (q.includes("urad")) return ["urad", "black gram"];
  if (q.includes("mustard")) return ["mustard", "rapeseed", "sarson"];
  if (q.includes("groundnut") || q.includes("peanut")) return ["groundnut", "peanut"];
  if (q.includes("chilli") || q.includes("mirchi")) return ["chilli", "chillies", "green chilli", "red chilli"];
  if (q.includes("brinjal") || q.includes("eggplant")) return ["brinjal", "eggplant"];
  if (q.includes("okra") || q.includes("bhindi")) return ["okra", "bhindi", "ladies finger"];
  if (q.includes("cumin") || q.includes("jeera")) return ["cumin", "jeera", "cummin"];
  if (q.includes("cotton")) return ["cotton", "kapas"];
  if (q.includes("soybean") || q.includes("soyabean")) return ["soyabean", "soybean"];
  return [q];
}

function normalizeRawRecords(
  rawRecords: Array<Record<string, unknown>>
): NormalizedMarketRecord[] {
  return rawRecords
    .map((record) => {
      const modalPrice = normalizeNumber(
        findValue(record, ["modal_price", "modalprice", "modal"])
      );
      if (modalPrice === null) return null;

      const minPrice = normalizeNumber(
        findValue(record, ["min_price", "minprice", "min"])
      );
      const maxPrice = normalizeNumber(
        findValue(record, ["max_price", "maxprice", "max"])
      );
      const marketValue = findValue(record, ["market", "mandi", "apmc"]);
      const districtValue = findValue(record, ["district"]);
      const stateValue = findValue(record, ["state"]);
      const commodityValue = findValue(record, ["commodity", "crop"]);
      const varietyValue = findValue(record, ["variety"]);
      const updatedValue = findValue(record, [
        "arrival_date",
        "date",
        "updated",
      ]);

      const updatedAt =
        typeof updatedValue === "string" && updatedValue.trim()
          ? updatedValue.trim()
          : new Date().toISOString().slice(0, 10);

      return {
        market:
          typeof marketValue === "string" && marketValue.trim()
            ? marketValue.trim()
            : "Unknown APMC",
        district:
          typeof districtValue === "string" ? districtValue.trim() : "",
        state: typeof stateValue === "string" ? stateValue.trim() : "",
        commodity:
          typeof commodityValue === "string"
            ? commodityValue.trim()
            : "Unknown",
        variety:
          typeof varietyValue === "string" ? varietyValue.trim() : "",
        minPrice,
        maxPrice,
        modalPrice,
        updatedAt,
        timestamp: parseMarketDate(updatedAt),
      };
    })
    .filter((r): r is NormalizedMarketRecord => r !== null);
}

async function fetchDataGovPage(
  filters: Record<string, string>,
  offset: number,
  limit: number
): Promise<{
  records: NormalizedMarketRecord[];
  rawCount: number;
  total: number;
}> {
  if (!MARKET_API_KEY || !MARKET_RESOURCE_ID) {
    throw new Error(
      "Market API environment variables (MARKET_API_KEY / MARKET_RESOURCE_ID) are not configured in .env"
    );
  }

  const params = new URLSearchParams({
    "api-key": MARKET_API_KEY,
    format: "json",
    limit: String(limit),
    offset: String(offset),
  });

  for (const [k, v] of Object.entries(filters)) {
    if (v.trim()) params.append(k, v.trim());
  }

  let lastErr: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 25000);

    try {
      const response = await fetch(
        `https://api.data.gov.in/resource/${MARKET_RESOURCE_ID}?${params}`,
        { signal: controller.signal }
      );
      if (!response.ok) {
        const text = await response.text();
        console.error("Data.gov.in error:", text);
        throw new Error(`Live data.gov.in API returned HTTP ${response.status}`);
      }
      const data = (await response.json()) as {
        records?: Array<Record<string, unknown>>;
        total?: number;
      };
      const rawRecords = Array.isArray(data.records) ? data.records : [];
      const normalized = normalizeRawRecords(rawRecords);
      const total =
        typeof data.total === "number" && Number.isFinite(data.total)
          ? data.total
          : rawRecords.length;
      return { records: normalized, rawCount: rawRecords.length, total };
    } catch (err) {
      lastErr = err;
      const isAbort = err instanceof Error && err.name === "AbortError";
      if (!isAbort || attempt === 1) throw err;
    } finally {
      clearTimeout(timeout);
    }
  }
  throw lastErr;
}

function maxRecordTimestamp(records: NormalizedMarketRecord[]): number {
  let maxTs = 0;
  for (const r of records) {
    if (r.timestamp > maxTs) maxTs = r.timestamp;
  }
  return maxTs;
}

// Fetches up to maxRecords from the NEWEST end of the data.gov.in resource,
// whether that resource is ordered oldest-first or newest-first.
async function queryDataGov(
  filters: Record<string, string>,
  maxRecords = 1000
): Promise<{ records: NormalizedMarketRecord[]; total: number }> {
  const pageSize = 1000;
  const firstPage = await fetchDataGovPage(filters, 0, pageSize);
  const total = firstPage.total;

  if (
    firstPage.rawCount === 0 ||
    total <= pageSize ||
    firstPage.rawCount < pageSize
  ) {
    return { records: firstPage.records, total };
  }

  // Peek at the tail page to determine if the resource is ordered oldest-first or newest-first
  const lastOffset = Math.max(
    pageSize,
    Math.floor((total - 1) / pageSize) * pageSize
  );
  const lastPage = await fetchDataGovPage(filters, lastOffset, pageSize);
  const isOldestFirst =
    maxRecordTimestamp(lastPage.records) >
    maxRecordTimestamp(firstPage.records);

  const collected: NormalizedMarketRecord[] = [];

  if (isOldestFirst) {
    // Walk backward from the end so we always get the newest available dates
    collected.push(...lastPage.records);
    let offset = lastOffset - pageSize;
    while (collected.length < maxRecords && offset >= 0) {
      const page = await fetchDataGovPage(filters, offset, pageSize);
      if (page.rawCount === 0) break;
      collected.push(...page.records);
      offset -= pageSize;
    }
  } else {
    // Walk forward from offset 0 (already newest-first)
    collected.push(...firstPage.records);
    let offset = pageSize;
    while (collected.length < maxRecords && offset < total) {
      const page = await fetchDataGovPage(filters, offset, pageSize);
      if (page.rawCount === 0) break;
      collected.push(...page.records);
      offset += pageSize;
    }
  }

  return { records: collected.slice(0, maxRecords), total };
}

// Fetches the newest records for a given state using server-side filters
async function fetchStateMarketRecords(
  state: string
): Promise<{
  fetchedAt: string;
  records: NormalizedMarketRecord[];
  datasetTotal: number;
}> {
  const cleanState = state.trim();
  const cacheKey = `state:${cleanState.toLowerCase()}`;
  const cached = marketQueryCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return {
      fetchedAt: cached.fetchedAt,
      records: cached.records,
      datasetTotal: cached.datasetTotal,
    };
  }

  let records: NormalizedMarketRecord[] = [];
  let datasetTotal = 0;
  if (cleanState) {
    // data.gov.in Agmarknet uses either "filters[state.keyword]" or "filters[state]" depending on resource version
    const kwRes = await queryDataGov(
      { "filters[state.keyword]": cleanState },
      5000
    );
    records = kwRes.records;
    datasetTotal = kwRes.total;
    if (records.length === 0) {
      const plainRes = await queryDataGov({ "filters[state]": cleanState }, 5000);
      records = plainRes.records;
      datasetTotal = plainRes.total;
    }
  } else {
    const allRes = await queryDataGov({}, 2000);
    records = allRes.records;
    datasetTotal = allRes.total;
  }

  // Filter strictly to the requested state in case the resource ignored an unknown filter param
  if (cleanState) {
    const stateKey = cleanState.toLowerCase().replace(/[^a-z]/g, "");
    const strict = records.filter((r) => {
      const rs = r.state.toLowerCase().replace(/[^a-z]/g, "");
      return rs && (rs === stateKey || rs.includes(stateKey) || stateKey.includes(rs));
    });
    records = strict;
  }

  const fetchedAt = new Date().toISOString();
  marketQueryCache.set(cacheKey, {
    expiresAt: Date.now() + 10 * 60 * 1000,
    fetchedAt,
    records,
    datasetTotal,
  });

  return { fetchedAt, records, datasetTotal };
}

// Direct server-side commodity query inside a state (catches commodities even on huge states)
async function fetchStateCommodityRecords(
  state: string,
  commodity: string
): Promise<{ records: NormalizedMarketRecord[]; datasetTotal: number }> {
  const cleanState = state.trim();
  const cleanCrop = commodity.trim();
  if (!cleanState || !cleanCrop) return { records: [], datasetTotal: 0 };

  const titleCrop =
    cleanCrop.charAt(0).toUpperCase() + cleanCrop.slice(1).toLowerCase();

  let res = await queryDataGov(
    {
      "filters[state.keyword]": cleanState,
      "filters[commodity]": titleCrop,
    },
    1000
  );
  if (res.records.length === 0) {
    res = await queryDataGov(
      {
        "filters[state]": cleanState,
        "filters[commodity]": titleCrop,
      },
      1000
    );
  }

  const stateKey = cleanState.toLowerCase().replace(/[^a-z]/g, "");
  const filtered = res.records.filter((r) => {
    const rs = r.state.toLowerCase().replace(/[^a-z]/g, "");
    return rs && (rs === stateKey || rs.includes(stateKey) || stateKey.includes(rs));
  });
  return { records: filtered, datasetTotal: res.total };
}

app.post("/api/soil-profile", async (req, res) => {
  try {
    const { latitude, longitude, moisturePercent, language } = req.body as {
      latitude: number;
      longitude: number;
      moisturePercent: number | null;
      language: "en" | "hi" | "bn";
    };

    const responseLanguage =
      language === "hi" ? "Hindi" : language === "bn" ? "Bengali" : "English";

    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      return res.status(400).json({ error: "Invalid coordinates" });
    }

    const params = new URLSearchParams({
      lon: String(longitude),
      lat: String(latitude),
      depth: "0-5cm",
      value: "mean",
    });
    params.append("property", "sand");
    params.append("property", "clay");
    params.append("property", "silt");

    let soilData: Record<string, unknown> | null = null;
    try {
      const soilResponse = await fetch(
        `https://rest.isric.org/soilgrids/v2.0/properties/query?${params}`
      );
      if (soilResponse.ok) {
        soilData = (await soilResponse.json()) as Record<string, unknown>;
      }
    } catch (error) {
      console.error("SoilGrids network error:", error);
    }

    const getMean = (property: string): number | null => {
      if (!soilData) return null;
      const properties = soilData.properties as
        | Array<{
            property: string;
            depths?: Array<{
              depth?: string;
              label?: string;
              values?: { mean?: number };
            }>;
          }>
        | Record<
            string,
            {
              values?: { mean?: number };
              depths?: Array<{
                depth?: string;
                label?: string;
                values?: { mean?: number };
              }>;
            }
          >
        | undefined;

      if (Array.isArray(properties)) {
        const entry = properties.find((item) => item.property === property);
        const depth = entry?.depths?.find(
          (item) => item.depth === "0-5cm" || item.label === "0-5cm"
        );
        return depth?.values?.mean ?? null;
      }

      if (properties && typeof properties === "object") {
        const entry = properties[property];
        if (!entry) return null;
        if (entry.values?.mean != null) return entry.values.mean;
        const depth = entry.depths?.find(
          (item) => item.depth === "0-5cm" || item.label === "0-5cm"
        );
        return depth?.values?.mean ?? null;
      }

      return null;
    };

    const sand = getMean("sand");
    const clay = getMean("clay");
    const silt = getMean("silt");

    if (sand === null || clay === null || silt === null || !genAI) {
      let summary: string;
      if (moisturePercent === null) {
        summary =
          language === "hi"
            ? "विश्वसनीय मिट्टी प्रोफ़ाइल उपलब्ध नहीं है।"
            : "Soil-moisture data is unavailable.";
      } else if (moisturePercent < 15) {
        summary =
          language === "hi"
            ? "मिट्टी बहुत सूखी है। सिंचाई की आवश्यकता हो सकती है।"
            : "Soil is extremely dry. Irrigation may be needed.";
      } else if (moisturePercent < 25) {
        summary =
          language === "hi"
            ? "मिट्टी में नमी कम है। सिंचाई से स्थिति सुधरेगी।"
            : "Soil moisture is low. Irrigation may help improve crop conditions.";
      } else if (moisturePercent <= 35) {
        summary =
          language === "hi"
            ? "मिट्टी की नमी सामान्य खेती के लिए उपयुक्त है।"
            : "Soil moisture is suitable for most general farming activities.";
      } else {
        summary =
          language === "hi"
            ? "मिट्टी बहुत गीली है। जल निकासी की जाँच करें।"
            : "Soil is moist. Monitor drainage before heavy irrigation.";
      }

      return res.json({
        profileAvailable: false,
        estimatedMoisturePercent: moisturePercent ?? 25,
        texture: null,
        fieldCapacityPercent: null,
        wiltingPointPercent: null,
        summary,
        confidence: "low",
      });
    }

    const model = genAI.getGenerativeModel({
      model: "gemini-3.5-flash-lite",
      generationConfig: { responseMimeType: "application/json" },
    });

    const result = await model.generateContent(`
      Respond entirely in ${responseLanguage}.
      Analyze this soil profile for farm guidance.
      Sand: ${sand}, Clay: ${clay}, Silt: ${silt}
      Current volumetric soil moisture: ${moisturePercent ?? "Unavailable"}%
      Return only valid JSON:
      {
        "profileAvailable": true,
        "texture": "loam",
        "fieldCapacityPercent": 0,
        "wiltingPointPercent": 0,
        "summary": "A short practical farm summary",
        "confidence": "medium"
      }
    `);

    return res.json(JSON.parse(result.response.text().trim()));
  } catch (error) {
    console.error("Soil profile request error:", error);
    return res.status(500).json({ error: "Could not process soil profile" });
  }
});

app.post("/api/place-context", async (req, res) => {
  const { latitude, longitude } = req.body as {
    latitude: number;
    longitude: number;
  };

  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return res.status(400).json({ error: "Invalid coordinates" });
  }

  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    localityLanguage: "en",
  });

  try {
    const response = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?${params}`
    );
    if (!response.ok) throw new Error("Reverse-geocoding failed");
    const place = await response.json();

    return res.json({
      city: place.city || place.locality || null,
      district: place.principalSubdivision || place.region || null,
      state: place.principalSubdivision || place.region || null,
    });
  } catch (error) {
    console.error(error);
    return res.status(502).json({ error: "Could not determine place" });
  }
});

app.post("/api/crop-markets", async (req, res) => {
  const { state, crop } = req.body as { state?: string; crop?: string };
  if (!state) {
    return res.status(400).json({ error: "State is required" });
  }

  try {
    const { records } = await fetchStateMarketRecords(state);
    const aliases = buildCropAliases(crop ?? "");

    const matched =
      aliases.length === 0
        ? records
        : records.filter((r) =>
            aliases.some((alias) => r.commodity.toLowerCase().includes(alias))
          );

    return res.json(matched.map(({ timestamp: _ts, ...rest }) => rest));
  } catch (error) {
    console.error("Market API request failed:", error);
    return res.status(502).json({
      error:
        error instanceof Error
          ? error.message
          : "Could not fetch live market prices",
    });
  }
});

app.post("/api/market-trends", async (req, res) => {
  const { state = "", crop = "" } = req.body as {
    state?: string;
    crop?: string;
  };

  if (!state.trim()) {
    return res.status(400).json({ error: "State is required" });
  }

  try {
    const { fetchedAt, records: stateRecords, datasetTotal: stateTotal } =
      await fetchStateMarketRecords(state);

    // Build complete list of live commodities in THIS state from data.gov.in
    const commodityCounts = new Map<string, number>();
    for (const r of stateRecords) {
      commodityCounts.set(
        r.commodity,
        (commodityCounts.get(r.commodity) ?? 0) + 1
      );
    }
    const availableCommodities = Array.from(commodityCounts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

    const aliases = buildCropAliases(crop);
    let matched =
      aliases.length === 0
        ? stateRecords
        : stateRecords.filter((r) =>
            aliases.some((alias) => r.commodity.toLowerCase().includes(alias))
          );
    let datasetTotal = stateTotal;

    // If not in cached state snapshot, issue a targeted server-side data.gov.in query
    // for that exact state + commodity (handles huge datasets past row 5,000)
    if (matched.length === 0 && crop.trim()) {
      const targeted = await fetchStateCommodityRecords(state, crop);
      if (targeted.records.length > 0) {
        matched = targeted.records;
        datasetTotal = targeted.datasetTotal;
      }
    }

    if (matched.length === 0) {
      return res.json({
        source: "data.gov.in",
        commodity: crop || "All",
        stateRequested: state,
        scopeUsed: "state",
        totalRecords: 0,
        datasetTotal,
        latestDate: null,
        fetchedAt,
        chartMode: "mandis",
        stats: null,
        timeSeries: [],
        markets: [],
        availableCommodities,
      });
    }

    const byDate = new Map<
      string,
      {
        date: string;
        timestamp: number;
        mins: number[];
        modals: number[];
        maxs: number[];
      }
    >();

    for (const r of matched) {
      const key = r.updatedAt;
      const bucket = byDate.get(key) ?? {
        date: key,
        timestamp: r.timestamp,
        mins: [],
        modals: [],
        maxs: [],
      };
      bucket.modals.push(r.modalPrice);
      bucket.mins.push(r.minPrice ?? r.modalPrice);
      bucket.maxs.push(r.maxPrice ?? r.modalPrice);
      byDate.set(key, bucket);
    }

    const avg = (arr: number[]) =>
      Math.round(arr.reduce((s, n) => s + n, 0) / (arr.length || 1));

    const timeSeries = Array.from(byDate.values())
      .sort((a, b) => a.timestamp - b.timestamp)
      .map((b) => ({
        label: b.date,
        date: b.date,
        minPrice: Math.min(...b.mins),
        modalPrice: avg(b.modals),
        maxPrice: Math.max(...b.maxs),
        recordCount: b.modals.length,
      }));

    const marketsSorted = [...matched]
      .sort((a, b) => b.modalPrice - a.modalPrice || b.timestamp - a.timestamp)
      .map(({ timestamp: _ts, ...rest }) => rest);

    const modalPrices = matched.map((r) => r.modalPrice);
    const minPrices = matched.map((r) => r.minPrice ?? r.modalPrice);
    const maxPrices = matched.map((r) => r.maxPrice ?? r.modalPrice);

    const avgModalPrice = avg(modalPrices);
    const minPrice = Math.min(...minPrices);
    const maxPrice = Math.max(...maxPrices);
    const latestPoint = timeSeries[timeSeries.length - 1];
    const currentModalPrice = latestPoint?.modalPrice ?? avgModalPrice;
    const spreadPct =
      minPrice > 0
        ? Math.round(((maxPrice - minPrice) / minPrice) * 1000) / 10
        : 0;

    return res.json({
      source: "data.gov.in",
      commodity: crop || matched[0].commodity,
      stateRequested: state,
      scopeUsed: "state",
      totalRecords: matched.length,
      datasetTotal,
      latestDate: latestPoint?.date ?? null,
      fetchedAt,
      chartMode: timeSeries.length >= 2 ? "timeseries" : "mandis",
      stats: {
        currentModalPrice,
        avgModalPrice,
        minPrice,
        maxPrice,
        spreadPct,
        bestMandi: marketsSorted[0],
      },
      timeSeries,
      markets: marketsSorted,
      availableCommodities,
    });
  } catch (error) {
    console.error("Market trends error:", error);
    return res.status(502).json({
      error:
        error instanceof Error
          ? error.message
          : "Could not fetch live market prices from data.gov.in",
    });
  }
});

app.post("/api/diagnose-leaf", async (req, res) => {
  const fallback = {
    crop: "Tomato",
    disease: "Early Blight detected",
    confidence: 94,
    pathogen: "Alternaria solani",
    severity: "Mild (Early Stage)",
    summary:
      "Concentric dark brown rings with faint yellowing halos visible on lower leaf surfaces.",
    recommendedAction:
      "Prune affected lower leaves, apply copper-based fungicide or neem oil solution.",
    organicSteps: [
      "Remove and destroy infected lower leaves to stop spore splashing.",
      "Spray Neem oil (5 ml/L) every 7 days in the morning.",
      "Switch from overhead watering to drip irrigation.",
    ],
    chemicalSteps: [
      "If lesions spread above 20% canopy, apply Copper Oxychloride 50% WP per label dosage.",
      "Observe a 7-day pre-harvest interval and wear gloves while spraying.",
    ],
    isDemo: true,
  };

  const { imageBase64, mimeType, cropName } = req.body as {
    imageBase64?: string;
    mimeType?: string;
    cropName?: string;
  };
  const cleanCropName =
    typeof cropName === "string"
      ? cropName.replace(/[\r\n"]+/g, " ").trim().slice(0, 80)
      : "";
  const effectiveFallback = {
    ...fallback,
    crop: cleanCropName || fallback.crop,
  };
  if (!genAI || !imageBase64) {
    return res.json({
      ...effectiveFallback,
      fallbackReason: !genAI ? "AI key not configured on server" : "No image data received",
    });
  }

  try {
    const cleanBase64 = imageBase64.includes(",")
      ? imageBase64.split(",")[1]
      : imageBase64;
    const cropHint = cleanCropName
      ? `\nThe user specified that this leaf is from the crop: ${cleanCropName}. Prioritize diseases affecting ${cleanCropName} and set the "crop" field to ${cleanCropName}.`
      : "";
    const model = genAI.getGenerativeModel({
      model: "gemini-3.5-flash-lite",
      generationConfig: { responseMimeType: "application/json" },
    });
    const result = await model.generateContent([
      `Analyze this crop leaf image for plant disease.${cropHint} Return ONLY valid JSON with:
      {
        "crop": "identified crop name (e.g., Tomato, Wheat, Rice, Potato, Cotton, or Unknown Crop)",
        "disease": "short diagnosis title",
        "confidence": 85,
        "pathogen": "scientific name or Healthy",
        "severity": "Mild (Early Stage) | Moderate | Severe",
        "summary": "1 sentence visual observation",
        "recommendedAction": "1 concise immediate step",
        "organicSteps": ["step 1", "step 2"],
        "chemicalSteps": ["step 1", "step 2"]
      }` + languageDirective(req),
      { inlineData: { data: cleanBase64, mimeType: mimeType || "image/jpeg" } },
    ]);
    const rawText = result.response
      .text()
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();
    const jsonStart = rawText.indexOf("{");
    const jsonEnd = rawText.lastIndexOf("}");
    const jsonSlice =
      jsonStart !== -1 && jsonEnd > jsonStart
        ? rawText.slice(jsonStart, jsonEnd + 1)
        : rawText;
    const parsed = JSON.parse(jsonSlice) as Record<string, unknown>;
    const toSteps = (val: unknown, fb: string[]) =>
      Array.isArray(val) && val.length > 0 ? val.map(String) : fb;
    const parsedConfidence = Number(parsed.confidence);
    return res.json({
      crop: cleanCropName || String(parsed.crop || "").trim() || "Unknown Crop",
      disease: String(parsed.disease || "").trim() || fallback.disease,
      confidence: Number.isFinite(parsedConfidence)
        ? Math.max(1, Math.min(100, Math.round(parsedConfidence)))
        : 85,
      pathogen: String(parsed.pathogen || "").trim() || "Unknown pathogen",
      severity: String(parsed.severity || "").trim() || fallback.severity,
      summary: String(parsed.summary || "").trim() || fallback.summary,
      recommendedAction:
        String(parsed.recommendedAction || "").trim() || fallback.recommendedAction,
      organicSteps: toSteps(parsed.organicSteps, fallback.organicSteps),
      chemicalSteps: toSteps(parsed.chemicalSteps, fallback.chemicalSteps),
      isDemo: false,
    });
  } catch (error) {
    const reason =
      error instanceof Error ? error.message : "Unexpected diagnosis error";
    console.error("Leaf diagnosis error:", reason);
    return res.json({
      ...effectiveFallback,
      fallbackReason: reason,
    });
  }
});

app.post("/api/parse-soil-report", async (req, res) => {
  const demoValues = {
    nitrogen: 64,
    phosphorus: 48,
    potassium: 132,
    ph: 6.5,
    isDemo: true,
  };
  const { imageBase64, mimeType } = req.body as {
    imageBase64?: string;
    mimeType?: string;
  };
  if (!genAI || !imageBase64) return res.json(demoValues);

  try {
    const cleanBase64 = imageBase64.includes(",")
      ? imageBase64.split(",")[1]
      : imageBase64;
    const model = genAI.getGenerativeModel({
      model: "gemini-3.5-flash-lite",
      generationConfig: { responseMimeType: "application/json" },
    });
    const result = await model.generateContent([
      `Extract Nitrogen (N kg/ha), Phosphorus (P kg/ha), Potassium (K kg/ha), and Soil pH from this soil lab report image.
      Return ONLY JSON: { "nitrogen": 60, "phosphorus": 40, "potassium": 120, "ph": 6.8 }`,
      { inlineData: { data: cleanBase64, mimeType: mimeType || "image/jpeg" } },
    ]);
    return res.json({ ...JSON.parse(result.response.text().trim()), isDemo: false });
  } catch (error) {
    console.error("Soil report parse error:", error);
    return res.json(demoValues);
  }
});

app.post("/api/analyze-soil-image", async (req, res) => {
  const { imageBase64, mimeType, location } = req.body as {
    imageBase64?: string;
    mimeType?: string;
    location?: string;
  };
  const locText = (location || "India").trim();

  if (!imageBase64) {
    return res.status(400).json({ error: "Soil image is required." });
  }

  const demoFallback = {
    soilType: "Medium Black / Clay Loam",
    texture: "Fine-to-medium granular texture",
    color: "Dark grayish-brown",
    moistureState: "Slightly moist",
    organicMatterCue: "Moderate surface humus cue",
    structureAndDrainage: "Blocky aggregates with moderate drainage",
    nitrogen: 50,
    phosphorus: 38,
    potassium: 145,
    ph: 7.4,
    organicCarbon: "0.55% (Medium)",
    salinityRisk: "Low to Moderate",
    confidence: "Low",
    chemicalNotes:
      "Estimated from demo soil profile and regional baseline for " +
      locText +
      ". Connect a live Gemini API key for image-based analysis.",
    isDemo: true,
  };

  if (!genAI) {
    return res.json(demoFallback);
  }

  try {
    const cleanBase64 = imageBase64.includes(",")
      ? imageBase64.split(",")[1]
      : imageBase64;
    const model = genAI.getGenerativeModel({
      model: "gemini-3.5-flash-lite",
      generationConfig: { responseMimeType: "application/json" },
    });
    const prompt = `You are an expert Indian agronomist and soil scientist.
Analyze this soil photograph taken near: "${locText}".

1. Analyze the PHYSICAL properties directly visible in the image (soil type/order, texture, color, moisture state, visible organic matter/residue cues, structure and drainage characteristics).
2. ESTIMATE the CHEMICAL properties by combining visual soil cues from the photo (color darkness, salt crusting, red iron-oxide tint, cracking clay, sandiness, organic residue) with typical regional soil characteristics of "${locText}".
Be realistic and calibrated: note that visual + location-based chemical values are estimates, not lab measurements.

Return ONLY valid JSON matching this exact schema (numbers must be numeric):
{
  "soilType": "e.g., Alluvial Sandy Loam or Black Cotton (Vertisol)",
  "texture": "short texture description",
  "color": "observed soil color (e.g., dark brown, reddish ochre, pale tan)",
  "moistureState": "Dry | Slightly moist | Moist | Wet / Waterlogged",
  "organicMatterCue": "short observation on visible humus/plant residue",
  "structureAndDrainage": "short description of clods/cracks/porosity and drainage",
  "nitrogen": 55,
  "phosphorus": 38,
  "potassium": 135,
  "ph": 7.1,
  "organicCarbon": "e.g., 0.5–0.7% (Medium)",
  "salinityRisk": "Low | Moderate | High",
  "confidence": "Low | Moderate | High",
  "chemicalNotes": "1-2 concise sentences explaining how the photo cues and ${locText} regional soil baseline informed these N, P, K, and pH estimates."
}

Keep numeric values within realistic Indian agricultural ranges:
- nitrogen: 10 to 140 (kg/ha)
- phosphorus: 10 to 100 (kg/ha)
- potassium: 40 to 200 (kg/ha)
- ph: 4.5 to 8.5`;

    const result = await model.generateContent([
      prompt + languageDirective(req),
      { inlineData: { data: cleanBase64, mimeType: mimeType || "image/jpeg" } },
    ]);
    const parsed = JSON.parse(result.response.text().trim()) as Record<string, unknown>;
    const clamp = (val: unknown, min: number, max: number, fallback: number) => {
      const n = Number(val);
      if (!Number.isFinite(n)) return fallback;
      return Math.min(max, Math.max(min, n));
    };

    return res.json({
      soilType: String(parsed.soilType || demoFallback.soilType),
      texture: String(parsed.texture || demoFallback.texture),
      color: String(parsed.color || demoFallback.color),
      moistureState: String(parsed.moistureState || demoFallback.moistureState),
      organicMatterCue: String(parsed.organicMatterCue || demoFallback.organicMatterCue),
      structureAndDrainage: String(
        parsed.structureAndDrainage || demoFallback.structureAndDrainage
      ),
      nitrogen: Math.round(clamp(parsed.nitrogen, 10, 140, 55)),
      phosphorus: Math.round(clamp(parsed.phosphorus, 10, 100, 38)),
      potassium: Math.round(clamp(parsed.potassium, 40, 200, 135)),
      ph: Number(clamp(parsed.ph, 4.5, 8.5, 7.0).toFixed(1)),
      organicCarbon: String(parsed.organicCarbon || demoFallback.organicCarbon),
      salinityRisk: String(parsed.salinityRisk || demoFallback.salinityRisk),
      confidence: String(parsed.confidence || "Moderate"),
      chemicalNotes: String(parsed.chemicalNotes || demoFallback.chemicalNotes),
      isDemo: false,
    });
  } catch (error) {
    console.error("Soil image analysis error:", error);
    return res.json({
      ...demoFallback,
      chemicalNotes:
        "Live AI analysis failed temporarily; showing regional baseline estimate for " +
        locText +
        ".",
    });
  }
});

app.post("/api/irrigation-advice", async (req, res) => {
  const {
    crop,
    location,
    season,
    temperature,
    humidity,
    soilMoisturePercent,
    dailyWaterMm,
    irrigationMethod,
    today,
  } = req.body as {
    crop?: string;
    location?: string;
    season?: string;
    temperature?: number | null;
    humidity?: number | null;
    soilMoisturePercent?: number | null;
    dailyWaterMm?: number;
    irrigationMethod?: string;
    today?: string;
  };

  const cropName = (crop || "Paddy").trim();
  const locText = (location || "India").trim();
  const baseDate =
    today && /^\d{4}-\d{2}-\d{2}$/.test(today)
      ? new Date(`${today}T00:00:00`)
      : new Date();
  const addDaysIso = (d: Date, days: number) => {
    const next = new Date(d);
    next.setDate(next.getDate() + days);
    const y = next.getFullYear();
    const m = String(next.getMonth() + 1).padStart(2, "0");
    const day = String(next.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  };

  const fallbackSowing = addDaysIso(baseDate, 3);
  const fallbackDuration = 110;
  const fallbackHarvest = addDaysIso(
    new Date(`${fallbackSowing}T00:00:00`),
    fallbackDuration
  );
  const mins = Math.max(20, Math.min(75, Math.round((dailyWaterMm || 5) * 6)));

  const demoFallback = {
    whenToWater: `Early morning (5:30–7:00 AM), ${mins} min per session, pausing on rainy days.`,
    howToWater: `${irrigationMethod || "Drip / Furrow"} irrigation targeting the active root zone without waterlogging.`,
    dailyMinutes: mins,
    tips: [
      `Water ${cropName} early in the morning to minimize evaporation losses in ${locText}.`,
      "Check soil moisture 5–8 cm below the surface before starting the pump.",
      "Pause irrigation whenever 24-hour forecast rainfall exceeds 5 mm.",
      "Apply organic mulch around rows to keep root-zone moisture steady.",
    ],
    idealSowingDate: fallbackSowing,
    idealHarvestDate: fallbackHarvest,
    durationDays: fallbackDuration,
    seasonNote: `Estimated ${season || "seasonal"} crop cycle baseline for ${cropName} in ${locText}.`,
    weeklyPlan: [
      { day: "Mon", status: "Scheduled", durationTime: `${mins} mins · 6:00 AM`, note: `${irrigationMethod || "Root-zone"} cycle` },
      { day: "Tue", status: "Paused", durationTime: "—", note: "Allow soil aeration" },
      { day: "Wed", status: "Scheduled", durationTime: `${mins} mins · 6:00 AM`, note: "Maintain moisture balance" },
      { day: "Thu", status: "Paused", durationTime: "—", note: "Check topsoil moisture" },
      { day: "Fri", status: "Scheduled", durationTime: `${Math.max(20, mins - 5)} mins · 6:30 AM`, note: "Morning refresh cycle" },
    ],
    cultivationMilestones: [
      {
        activity: "Fertilizing",
        title: "Basal NPK & Compost Application",
        dayOffset: 0,
        date: fallbackSowing,
        note: `Incorporate well-rotted FYM/compost and basal phosphorus/potash into soil before sowing ${cropName}.`,
      },
      {
        activity: "Weeding",
        title: "First Manual Weeding & Inter-cultivation",
        dayOffset: 20,
        date: addDaysIso(new Date(`${fallbackSowing}T00:00:00`), 20),
        note: "Remove early competing weeds and loosen topsoil for better aeration and root growth.",
      },
      {
        activity: "Fertilizing",
        title: "First Top-Dress Nitrogen (Urea)",
        dayOffset: 30,
        date: addDaysIso(new Date(`${fallbackSowing}T00:00:00`), 30),
        note: "Apply split nitrogen dose after light irrigation when soil is moist.",
      },
      {
        activity: "Spraying",
        title: "Preventive Neem / Pest Monitoring Spray",
        dayOffset: 45,
        date: addDaysIso(new Date(`${fallbackSowing}T00:00:00`), 45),
        note: "Inspect leaf undersides and spray Neem oil (5 ml/L) in early morning or late evening as preventive care.",
      },
      {
        activity: "Fertilizing",
        title: "Flowering / Grain-Fill Nutrient Boost",
        dayOffset: 65,
        date: addDaysIso(new Date(`${fallbackSowing}T00:00:00`), 65),
        note: "Support flowering and yield development with recommended potash or micronutrient foliar feed.",
      },
    ],
    isDemo: true,
  };

  if (!genAI) return res.json(demoFallback);

  try {
    const model = genAI.getGenerativeModel({
      model: "gemini-3.5-flash-lite",
      generationConfig: { responseMimeType: "application/json" },
    });
    const todayStr = addDaysIso(baseDate, 0);
    const prompt = `You are an expert Indian agronomist and irrigation engineer.
Provide tailored irrigation guidance (PRIMARY FOCUS) along with key cultivation milestones and realistic sowing/harvest dates for:
- Crop: ${cropName}
- Location: ${locText}
- Typical Season: ${season || "Standard Indian season"}
- Current Weather: Temp ${temperature ?? "unknown"}°C, Humidity ${humidity ?? "unknown"}%, Soil Moisture ${soilMoisturePercent ?? "unknown"}%
- Baseline Water Need: ${dailyWaterMm ?? 5} mm/day
- Preferred Method: ${irrigationMethod || "Drip / Sprinkler / Furrow"}
- Today's Date: ${todayStr}

Return ONLY valid JSON matching this exact schema:
{
  "whenToWater": "concise timing & frequency (1 sentence)",
  "howToWater": "recommended method, depth & pressure/flow guidance (1 sentence)",
  "dailyMinutes": 35,
  "tips": ["tip 1", "tip 2", "tip 3", "tip 4"],
  "idealSowingDate": "YYYY-MM-DD",
  "idealHarvestDate": "YYYY-MM-DD",
  "durationDays": 110,
  "seasonNote": "1 concise sentence explaining why these sowing & harvest dates fit ${cropName} in ${locText}",
  "weeklyPlan": [
    { "day": "Mon", "status": "Scheduled", "durationTime": "35 mins · 6:00 AM", "note": "short reason" }
  ],
  "cultivationMilestones": [
    { "activity": "Fertilizing", "title": "Basal NPK & Compost", "dayOffset": 0, "date": "YYYY-MM-DD", "note": "concise practical action guidance" }
  ]
}

Rules:
- Keep irrigation as the primary focus in whenToWater, howToWater, tips, and weeklyPlan.
- idealSowingDate must be on or after ${todayStr} in YYYY-MM-DD format.
- idealHarvestDate must be strictly after idealSowingDate by roughly durationDays.
- weeklyPlan must have 5 to 7 entries with status strictly "Scheduled" or "Paused".
- cultivationMilestones must have 4 to 6 crop-specific events (e.g., basal fertilizing, weeding, top-dress fertilizing, pest/fungal preventive spraying, flowering/grain-fill care).
- Each milestone's "activity" MUST be strictly one of: "Fertilizing", "Weeding", or "Spraying".
- Each milestone's "dayOffset" must be >= 0 and strictly less than durationDays, and its "date" must match idealSowingDate + dayOffset.
- Keep tips practical, specific to ${cropName} and current weather.`;

    const result = await model.generateContent(prompt + languageDirective(req));
    const parsed = JSON.parse(result.response.text().trim()) as Record<string, unknown>;
    const validDate = (val: unknown, fb: string) =>
      typeof val === "string" && /^\d{4}-\d{2}-\d{2}$/.test(val) ? val : fb;

    const rawTips = Array.isArray(parsed.tips) ? parsed.tips.map(String).filter(Boolean) : [];
    const rawPlan = Array.isArray(parsed.weeklyPlan)
      ? parsed.weeklyPlan
          .map((item) => {
            const p = item as Record<string, unknown>;
            return {
              day: String(p.day || "Day"),
              status: p.status === "Paused" ? "Paused" : "Scheduled",
              durationTime: String(p.durationTime || "—"),
              note: String(p.note || ""),
            };
          })
          .slice(0, 7)
      : [];

    const todayIso = addDaysIso(baseDate, 0);
    let sowing = validDate(parsed.idealSowingDate, fallbackSowing);
    if (sowing < todayIso) {
      sowing = fallbackSowing;
    }

    const durationDays = Math.max(
      30,
      Math.min(365, Math.round(Number(parsed.durationDays) || fallbackDuration))
    );
    const sowingDateObj = new Date(`${sowing}T00:00:00`);
    const minHarvestIso = addDaysIso(sowingDateObj, Math.min(30, durationDays));
    let harvest = validDate(
      parsed.idealHarvestDate,
      addDaysIso(sowingDateObj, durationDays)
    );
    if (harvest <= sowing || harvest < minHarvestIso) {
      harvest = addDaysIso(sowingDateObj, durationDays);
    }

    const computedDurationDays = Math.max(
      30,
      Math.round(
        (new Date(`${harvest}T00:00:00`).getTime() - sowingDateObj.getTime()) /
          (1000 * 60 * 60 * 24)
      )
    );

    const allowedActivities = new Set(["Fertilizing", "Weeding", "Spraying"]);
    const rawMilestones = Array.isArray(parsed.cultivationMilestones)
      ? parsed.cultivationMilestones
          .map((item) => {
            const m = item as Record<string, unknown>;
            const activity = allowedActivities.has(String(m.activity))
              ? (String(m.activity) as "Fertilizing" | "Weeding" | "Spraying")
              : "Fertilizing";
            const offset = Math.max(
              0,
              Math.min(
                computedDurationDays - 1,
                Math.round(Number(m.dayOffset) || 0)
              )
            );
            const expectedDate = addDaysIso(sowingDateObj, offset);
            const candidateDate = validDate(m.date, expectedDate);
            const finalDate =
              candidateDate >= sowing && candidateDate < harvest
                ? candidateDate
                : expectedDate;
            return {
              activity,
              title: String(m.title || activity),
              dayOffset: Math.max(
                0,
                Math.round(
                  (new Date(`${finalDate}T00:00:00`).getTime() -
                    sowingDateObj.getTime()) /
                    (1000 * 60 * 60 * 24)
                )
              ),
              date: finalDate,
              note: String(m.note || ""),
            };
          })
          .sort((a, b) => a.date.localeCompare(b.date))
          .slice(0, 8)
      : [];

    const finalMilestones =
      rawMilestones.length > 0
        ? rawMilestones
        : demoFallback.cultivationMilestones.map((m) => {
            const offset = Math.min(m.dayOffset, computedDurationDays - 1);
            return {
              ...m,
              dayOffset: offset,
              date: addDaysIso(sowingDateObj, offset),
            };
          });

    return res.json({
      whenToWater: String(parsed.whenToWater || demoFallback.whenToWater),
      howToWater: String(parsed.howToWater || demoFallback.howToWater),
      dailyMinutes: Math.max(10, Math.min(180, Math.round(Number(parsed.dailyMinutes) || mins))),
      tips: rawTips.length > 0 ? rawTips.slice(0, 6) : demoFallback.tips,
      idealSowingDate: sowing,
      idealHarvestDate: harvest,
      durationDays: computedDurationDays,
      seasonNote: String(parsed.seasonNote || demoFallback.seasonNote),
      weeklyPlan: rawPlan.length >= 3 ? rawPlan : demoFallback.weeklyPlan,
      cultivationMilestones: finalMilestones,
      isDemo: false,
    });
  } catch (error) {
    console.error("Irrigation advice error:", error);
    return res.json(demoFallback);
  }
});

app.post("/api/identify-pest", async (req, res) => {
  const fallback = {
    id: "fall-armyworm",
    name: "Fall Armyworm",
    scientificName: "Spodoptera frugiperda",
    category: "Insect Pests",
    riskLevel: "High Risk",
    regionStatus: "Active in Region",
    affectedCrops: ["Maize", "Paddy", "Sorghum"],
    symptoms:
      "Window-pane leaf feeding on young whorls and sawdust-like frass inside the shoot.",
    organicControl:
      "Encourage natural predators such as parasitoid wasps and ladybugs. Spray Neem oil (5 ml/L) in late evening.",
    chemicalControl:
      "Follow local guidance and product label instructions. Wear protective gear and observe the pre-harvest interval.",
  };
  const { imageBase64, mimeType } = req.body as {
    imageBase64?: string;
    mimeType?: string;
  };
  if (!genAI || !imageBase64) return res.json(fallback);

  try {
    const cleanBase64 = imageBase64.includes(",")
      ? imageBase64.split(",")[1]
      : imageBase64;
    const model = genAI.getGenerativeModel({
      model: "gemini-3.5-flash-lite",
      generationConfig: { responseMimeType: "application/json" },
    });
    const result = await model.generateContent([
      `Identify the agricultural insect pest or weed in this photo. Return ONLY valid JSON:
      {
        "id": "kebab-id",
        "name": "Common Name",
        "scientificName": "Latin Name",
        "category": "Insect Pests",
        "riskLevel": "High Risk",
        "regionStatus": "Active in Region",
        "affectedCrops": ["Crop 1", "Crop 2"],
        "symptoms": "Short description of symptoms",
        "organicControl": "Safe organic recommendation",
        "chemicalControl": "Label-safe chemical control note"
      }` + languageDirective(req),
      { inlineData: { data: cleanBase64, mimeType: mimeType || "image/jpeg" } },
    ]);
    return res.json(JSON.parse(result.response.text().trim()));
  } catch (error) {
    console.error("Pest identify error:", error);
    return res.json(fallback);
  }
});

app.post("/api/pest-control-guide", async (req, res) => {
  const {
    name = "",
    scientificName = "",
    category = "Insect Pests",
    affectedCrops = [],
    symptoms = "",
    organicControl = "",
    chemicalControl = "",
    location = "India",
  } = req.body as {
    name?: string;
    scientificName?: string;
    category?: string;
    affectedCrops?: string[];
    symptoms?: string;
    organicControl?: string;
    chemicalControl?: string;
    location?: string;
  };

  if (!name.trim()) {
    return res.status(400).json({ error: "Pest or weed name is required." });
  }

  const cropsText =
    Array.isArray(affectedCrops) && affectedCrops.length > 0
      ? affectedCrops.join(", ")
      : "affected crops";

  const demoFallback = {
    name: name.trim(),
    scientificName: scientificName.trim(),
    overview: `${name.trim()} is a significant ${category.toLowerCase()} threat affecting ${cropsText} in ${location}. Early detection and Integrated Pest Management (IPM) reduce yield loss and protect beneficial insects.`,
    identificationSigns: [
      symptoms || `Look for characteristic feeding marks, holes, or discoloration on leaves and shoots.`,
      "Inspect the undersides of young leaves and inner whorls early in the morning.",
      "Check field borders first, where infestations typically establish.",
      "Monitor for sudden patchy wilting, frass, honeydew, or vigorous competing weed clusters.",
    ],
    economicThreshold:
      "Begin organic intervention immediately upon first sighting. Consider targeted chemical control only if more than 10–15% of plants or leaf area show active damage.",
    preventionSteps: [
      "Rotate crops seasonally with non-host varieties to disrupt pest and weed lifecycles.",
      "Clear crop residue, fallen debris, and bund weeds immediately after harvest.",
      "Use pheromone traps or yellow sticky traps around field edges for early monitoring.",
      "Maintain balanced NPK fertilization — excessive nitrogen attracts soft-bodied pests.",
    ],
    organicProtocol: [
      organicControl || "Spray Neem oil (5 ml/L) mixed with mild soap emulsifier during early morning or late evening.",
      "Conserve natural predators such as ladybirds, lacewings, and parasitoid wasps.",
      "Repeat biological/neem applications every 7 days for 2–3 cycles until pressure drops.",
      "Use manual removal, solarization, or thick organic mulching to suppress weed regrowth.",
    ],
    chemicalProtocol: [
      chemicalControl || "Use only locally registered crop-protection products approved for your exact crop.",
      "Strictly follow label dosage, dilution rate, and recommended water volume per acre.",
      "Rotate chemical modes of action between sprays to prevent pest resistance.",
      "Observe the mandatory pre-harvest interval (PHI) listed on the product label before harvesting.",
    ],
    safetyNotes: [
      "Always wear gloves, eye protection, a face mask, and long sleeves when mixing or spraying.",
      "Avoid spraying during peak sun or flowering hours to protect honeybees and pollinators.",
      "Keep spray drift away from ponds, wells, grazing animals, and neighboring food crops.",
    ],
    monitoringSchedule:
      "Scout 20–25 random plants across the field every 3–4 days for two weeks after treatment to confirm control.",
    isDemo: true,
  };

  if (!genAI) {
    return res.json(demoFallback);
  }

  try {
    const model = genAI.getGenerativeModel({
      model: "gemini-3.5-flash-lite",
      generationConfig: { responseMimeType: "application/json" },
    });
    const prompt = `You are a senior Indian Integrated Pest Management (IPM) scientist and extension officer.
Write a detailed, practical, farmer-safe control guide for:
- Name: ${name.trim()}
- Scientific Name: ${scientificName.trim() || "N/A"}
- Category: ${category}
- Affected Crops: ${cropsText}
- Observed Symptoms: ${symptoms || "Standard field damage"}
- Baseline Organic Note: ${organicControl || "None"}
- Baseline Chemical Note: ${chemicalControl || "None"}
- Region: ${location}

Return ONLY valid JSON matching this exact schema:
{
  "name": "${name.trim()}",
  "scientificName": "${scientificName.trim()}",
  "overview": "2-3 sentences on biology, seasonal spread, and crop damage mechanism",
  "identificationSigns": ["sign 1", "sign 2", "sign 3", "sign 4"],
  "economicThreshold": "1-2 sentences on exact threshold when to escalate from organic to chemical control",
  "preventionSteps": ["step 1", "step 2", "step 3", "step 4"],
  "organicProtocol": ["detailed step 1 with timing/concentration", "step 2", "step 3", "step 4"],
  "chemicalProtocol": ["label-safe step 1 naming active ingredient class if standard in India", "step 2", "step 3", "step 4"],
  "safetyNotes": ["safety note 1", "safety note 2", "safety note 3"],
  "monitoringSchedule": "1 concise sentence on post-treatment scouting frequency"
}

Keep chemical recommendations strictly label-safe, responsible, and compliant with Indian agricultural extension best practices (no banned substances).` + languageDirective(req);

    const result = await model.generateContent(prompt);
    const parsed = JSON.parse(result.response.text().trim()) as Record<string, unknown>;
    const toList = (val: unknown, fb: string[]) =>
      Array.isArray(val) && val.length > 0 ? val.map(String).filter(Boolean).slice(0, 6) : fb;

    return res.json({
      name: String(parsed.name || name.trim()),
      scientificName: String(parsed.scientificName || scientificName.trim()),
      overview: String(parsed.overview || demoFallback.overview),
      identificationSigns: toList(parsed.identificationSigns, demoFallback.identificationSigns),
      economicThreshold: String(parsed.economicThreshold || demoFallback.economicThreshold),
      preventionSteps: toList(parsed.preventionSteps, demoFallback.preventionSteps),
      organicProtocol: toList(parsed.organicProtocol, demoFallback.organicProtocol),
      chemicalProtocol: toList(parsed.chemicalProtocol, demoFallback.chemicalProtocol),
      safetyNotes: toList(parsed.safetyNotes, demoFallback.safetyNotes),
      monitoringSchedule: String(parsed.monitoringSchedule || demoFallback.monitoringSchedule),
      isDemo: false,
    });
  } catch (error) {
    console.error("Pest control guide error:", error);
    return res.json(demoFallback);
  }
});

app.post("/api/crop-recommendations", async (req, res) => {
  const { state, areaAcres = 1 } = req.body as {
    state: string;
    areaAcres?: number;
  };

  if (!state) return res.status(400).json({ error: "State is required" });
  if (!Number.isFinite(areaAcres) || areaAcres <= 0) {
    return res.status(400).json({ error: "Area must be a positive number" });
  }

  const normalizedState = state.trim();
  const cacheKey = `${normalizedState.toLowerCase()}:${areaAcres}`;
  const cached = recommendationCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return res.json(cached.data);
  }

  let stateRecords: NormalizedMarketRecord[] = [];
  try {
    const live = await fetchStateMarketRecords(normalizedState);
    stateRecords = live.records;
  } catch (error) {
    const reason =
      error instanceof Error && error.name === "AbortError"
        ? "data.gov.in timed out (AbortError)"
        : error instanceof Error
          ? error.message
          : String(error);
    console.warn(
      `Live recommendation price fetch unavailable for ${normalizedState} (${reason}); using benchmark prices.`
    );
  }

  const regionalProfiles = CROP_PROFILES.filter((profile) =>
    profile.states.some(
      (profileState) =>
        profileState.toLowerCase() === normalizedState.toLowerCase()
    )
  );
  const profiles =
    regionalProfiles.length > 0 ? regionalProfiles : CROP_PROFILES;

  const recommendations = profiles.map((profile) => {
    const matchingLive = stateRecords
      .filter((r) =>
        profile.harvestAlias.some((alias) =>
          r.commodity.toLowerCase().includes(alias.toLowerCase())
        )
      )
      .sort((a, b) => b.timestamp - a.timestamp);

    const priceUsed =
      matchingLive.length > 0
        ? Math.round(
            matchingLive.slice(0, 5).reduce((s, r) => s + r.modalPrice, 0) /
              Math.min(5, matchingLive.length)
          )
        : profile.fallbackPricePerQuintal;

    const profit = calculateProfit(profile, priceUsed, areaAcres);

    return {
      ...profit,
      nearbyMarkets: matchingLive
        .slice(0, 5)
        .map(({ timestamp: _ts, ...rest }) => rest),
      confidence:
        matchingLive.length >= 3
          ? ("high" as const)
          : matchingLive.length > 0
            ? ("medium" as const)
            : ("low" as const),
    };
  });

  recommendations.sort(
    (a, b) => b.expectedProfitPerAcre - a.expectedProfitPerAcre
  );

  const responseData = { recommendations };
  if (stateRecords.length > 0) {
    recommendationCache.set(cacheKey, {
      expiresAt: Date.now() + 30 * 60 * 1000,
      data: responseData,
    });
  }

  return res.json(responseData);
});

app.post("/api/market-forecast", async (req, res) => {
  const {
    state = "",
    commodity = "",
    horizonDays = 14,
    history = [],
    stats = null,
  } = req.body as {
    state?: string;
    commodity?: string;
    horizonDays?: number;
    history?: Array<{
      date: string;
      minPrice: number;
      modalPrice: number;
      maxPrice: number;
      recordCount: number;
    }>;
    stats?: {
      currentModalPrice: number;
      avgModalPrice: number;
      minPrice: number;
      maxPrice: number;
      spreadPct: number;
    } | null;
  };

  if (!genAI) {
    return res.status(500).json({
      error:
        "GEMINI_API_KEY is not configured in .env. Add it and restart npm run server to enable AI price forecasts.",
    });
  }

  if (!commodity.trim() || !stats) {
    return res.status(400).json({
      error: "Live commodity market data is required before forecasting.",
    });
  }

  const safeHorizon = Math.min(60, Math.max(3, Math.round(horizonDays)));
  const lastHistory = history[history.length - 1];
  const baseTs =
    lastHistory?.date && parseMarketDate(lastHistory.date) > 0
      ? parseMarketDate(lastHistory.date)
      : Date.now();

  const numSteps = safeHorizon <= 7 ? 7 : safeHorizon <= 14 ? 7 : 6;
  const stepDays = Math.max(1, Math.round(safeHorizon / numSteps));
  const futureDates: string[] = [];
  for (let i = 1; i <= numSteps; i++) {
    const d = new Date(baseTs + i * stepDays * 24 * 60 * 60 * 1000);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    futureDates.push(`${yyyy}-${mm}-${dd}`);
  }

  const todayIso = new Date().toISOString().slice(0, 10);
  const currentMonth = new Date().getMonth() + 1;
  const season =
    currentMonth >= 6 && currentMonth <= 10
      ? "Kharif"
      : currentMonth >= 11 || currentMonth <= 2
        ? "Rabi"
        : "Zaid";

  const recentSlice = history.slice(-15);

  try {
    const model = genAI.getGenerativeModel({
      model: "gemini-3.5-flash-lite",
      generationConfig: { responseMimeType: "application/json" },
    });

    const prompt = `You are an Indian agricultural market analyst specializing in Agmarknet APMC mandi prices.
Today's date: ${todayIso} (${season} season).
Commodity: ${commodity}
State: ${state}
Forecast horizon: ${safeHorizon} days ahead.

Live data.gov.in summary stats (INR per quintal):
- Latest modal price: ₹${stats.currentModalPrice}
- Average modal price: ₹${stats.avgModalPrice}
- Observed min–max range: ₹${stats.minPrice} – ₹${stats.maxPrice}
- Price spread: ${stats.spreadPct}%

Recent daily historical observations from data.gov.in (date, min, modal, max, markets):
${JSON.stringify(recentSlice)}

Task:
Generate a realistic, grounded short-term forecast for these exact future dates: ${JSON.stringify(futureDates)}.
Anchor the start smoothly near ₹${stats.currentModalPrice}. Keep predictions realistic for Indian mandi volatility.
Explain clearly WHY you made these predictions (referencing momentum, observed min–max spread, state-level seasonality/arrivals in ${state}, and typical demand/storage factors for ${commodity}).

Return ONLY valid JSON with this exact schema:
{
  "trendDirection": "rising" | "stable" | "falling",
  "confidence": "low" | "medium" | "high",
  "summary": "1-2 concise sentences summarizing the expected price path and farmer takeaway.",
  "reasons": [
    "Reason 1 grounded in the live price data",
    "Reason 2 grounded in seasonality / arrivals",
    "Reason 3 grounded in spread / demand / storage dynamics"
  ],
  "forecast": [
    { "date": "YYYY-MM-DD", "predictedModal": 0, "low": 0, "high": 0 }
  ]
}`;

    const result = await model.generateContent(prompt + languageDirective(req));
    const raw = result.response.text().trim();
    const parsed = JSON.parse(raw) as {
      trendDirection?: "rising" | "stable" | "falling";
      confidence?: "low" | "medium" | "high";
      summary?: string;
      reasons?: string[];
      forecast?: Array<{
        date: string;
        predictedModal: number;
        low: number;
        high: number;
      }>;
    };

    const normalizedForecast = (parsed.forecast ?? []).map((pt, idx) => {
      const date = pt.date || futureDates[idx] || todayIso;
      const modal = Math.round(Number(pt.predictedModal) || stats.currentModalPrice);
      const low = Math.round(Number(pt.low) || modal * 0.96);
      const high = Math.round(Number(pt.high) || modal * 1.04);
      return {
        date,
        label: date,
        predictedModal: modal,
        low: Math.min(low, modal),
        high: Math.max(high, modal),
      };
    });

    return res.json({
      source: "gemini",
      commodity,
      state,
      horizonDays: safeHorizon,
      trendDirection: parsed.trendDirection ?? "stable",
      confidence: parsed.confidence ?? "medium",
      summary: parsed.summary ?? "Short-term forecast generated from live mandi data.",
      reasons: Array.isArray(parsed.reasons) ? parsed.reasons : [],
      forecast: normalizedForecast,
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Market forecast error:", error);
    return res.status(502).json({
      error:
        error instanceof Error
          ? error.message
          : "Gemini could not generate a price forecast right now.",
    });
  }
});

app.post("/api/crop-profit-projection", async (req, res) => {
  const {
    state = "",
    commodity = "",
    currentModalPrice = 0,
    avgModalPrice = 0,
    forecastPoints = [],
    forecastTrend = null,
    today = "",
  } = req.body as {
    state?: string;
    commodity?: string;
    currentModalPrice?: number;
    avgModalPrice?: number;
    forecastPoints?: Array<{ date: string; predictedPrice: number }>;
    forecastTrend?: string | null;
    today?: string;
  };

  if (!commodity.trim()) {
    return res.status(400).json({ error: "Commodity name is required." });
  }

  const baseDate =
    today && /^\d{4}-\d{2}-\d{2}$/.test(today)
      ? new Date(`${today}T00:00:00`)
      : new Date();
  const addDaysIso = (d: Date, days: number) => {
    const next = new Date(d);
    next.setDate(next.getDate() + days);
    return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}-${String(
      next.getDate()
    ).padStart(2, "0")}`;
  };
  const validDate = (val: unknown, fb: string) =>
    typeof val === "string" && /^\d{4}-\d{2}-\d{2}$/.test(val) ? val : fb;

  const hasForecast = Array.isArray(forecastPoints) && forecastPoints.length > 0;
  const lastProjectedPrice = hasForecast
    ? Number(forecastPoints[forecastPoints.length - 1].predictedPrice)
    : 0;
  const anchorPrice = Math.max(
    100,
    Math.round(currentModalPrice || avgModalPrice || lastProjectedPrice || 2400)
  );
  const defaultHarvestPrice =
    lastProjectedPrice > 0
      ? Math.round(lastProjectedPrice)
      : Math.round(anchorPrice * (forecastTrend === "rising" ? 1.05 : forecastTrend === "falling" ? 0.96 : 1.02));

  const fallbackSowing = addDaysIso(baseDate, 7);
  const fallbackDuration = 110;
  const fallbackHarvest = addDaysIso(
    new Date(`${fallbackSowing}T00:00:00`),
    fallbackDuration
  );

  const buildResult = (opts: {
    idealSowingWindow: string;
    idealHarvestWindow: string;
    idealSowingDate: string;
    idealHarvestDate: string;
    durationDays: number;
    expectedYieldQtPerHectare: number;
    projectedHarvestPricePerQt: number;
    costBreakdownPerHectare: {
      seedsAndPlanting: number;
      fertilizersAndNutrients: number;
      irrigationAndPower: number;
      pesticidesAndWeeding: number;
      laborAndHarvesting: number;
      durationAndHolding: number;
    };
    explanation: string;
    keyFactors: string[];
    confidence: string;
    isDemo: boolean;
  }) => {
    const cost = opts.costBreakdownPerHectare;
    const totalCostPerHectare =
      cost.seedsAndPlanting +
      cost.fertilizersAndNutrients +
      cost.irrigationAndPower +
      cost.pesticidesAndWeeding +
      cost.laborAndHarvesting +
      cost.durationAndHolding;
    const totalCostPerAcre = Math.round(totalCostPerHectare / 2.47105);
    const yieldQtPerAcre = Number((opts.expectedYieldQtPerHectare / 2.47105).toFixed(1));
    const revenuePerHectare = Math.round(
      opts.expectedYieldQtPerHectare * opts.projectedHarvestPricePerQt
    );
    const revenuePerAcre = Math.round(revenuePerHectare / 2.47105);
    const profitPerHectare = revenuePerHectare - totalCostPerHectare;
    const profitPerAcre = revenuePerAcre - totalCostPerAcre;
    const roiPercent =
      totalCostPerHectare > 0
        ? Math.round((profitPerHectare / totalCostPerHectare) * 100)
        : 0;
    const breakEvenPricePerQt =
      opts.expectedYieldQtPerHectare > 0
        ? Math.round(totalCostPerHectare / opts.expectedYieldQtPerHectare)
        : 0;

    return {
      commodity: commodity.trim(),
      state: state.trim() || "India",
      usedForecastData: hasForecast,
      currentPricePerQt: anchorPrice,
      projectedHarvestPricePerQt: opts.projectedHarvestPricePerQt,
      idealSowingWindow: opts.idealSowingWindow,
      idealHarvestWindow: opts.idealHarvestWindow,
      idealSowingDate: opts.idealSowingDate,
      idealHarvestDate: opts.idealHarvestDate,
      durationDays: opts.durationDays,
      expectedYieldQtPerHectare: Number(opts.expectedYieldQtPerHectare.toFixed(1)),
      expectedYieldQtPerAcre: yieldQtPerAcre,
      costBreakdownPerHectare: cost,
      totalCostPerHectare,
      totalCostPerAcre,
      projectedRevenuePerHectare: revenuePerHectare,
      projectedRevenuePerAcre: revenuePerAcre,
      projectedProfitPerHectare: profitPerHectare,
      projectedProfitPerAcre: profitPerAcre,
      roiPercent,
      breakEvenPricePerQt,
      explanation: opts.explanation,
      keyFactors: opts.keyFactors,
      confidence: opts.confidence,
      isDemo: opts.isDemo,
    };
  };

  const demoFallback = buildResult({
    idealSowingWindow: `${fallbackSowing} (Next optimal window)`,
    idealHarvestWindow: `${fallbackHarvest} (~${fallbackDuration} days later)`,
    idealSowingDate: fallbackSowing,
    idealHarvestDate: fallbackHarvest,
    durationDays: fallbackDuration,
    expectedYieldQtPerHectare: 32,
    projectedHarvestPricePerQt: defaultHarvestPrice,
    costBreakdownPerHectare: {
      seedsAndPlanting: 6500,
      fertilizersAndNutrients: 9500,
      irrigationAndPower: 7200,
      pesticidesAndWeeding: 4800,
      laborAndHarvesting: 12000,
      durationAndHolding: 5500,
    },
    explanation: `Baseline profitability estimate for ${commodity.trim()} in ${
      state.trim() || "India"
    } using ${
      hasForecast ? "your generated price projection" : "current live mandi prices"
    } (₹${defaultHarvestPrice.toLocaleString("en-IN")}/qt) and typical cultivation costs.`,
    keyFactors: [
      hasForecast
        ? `Anchored to projected price of ₹${defaultHarvestPrice.toLocaleString("en-IN")}/qt from the chart forecast.`
        : "Using live mandi average price as harvest price anchor.",
      "Fertilizer, irrigation, and labor account for the majority of cultivation cost.",
      "Duration-linked holding cost scales with total days from sowing to harvest.",
    ],
    confidence: "low",
    isDemo: true,
  });

  if (!genAI) {
    return res.json(demoFallback);
  }

  try {
    const model = genAI.getGenerativeModel({
      model: "gemini-3.5-flash-lite",
      generationConfig: { responseMimeType: "application/json" },
    });
    const forecastSnippet = hasForecast
      ? `User generated a forecast of ${forecastPoints.length} future points ending at ₹${lastProjectedPrice}/qt (trend: ${forecastTrend || "stable"}). Sample: ${JSON.stringify(forecastPoints.slice(-5))}`
      : "No forecast points generated yet; use current live mandi price and seasonal Indian supply-demand judgment.";

    const prompt = `You are an expert Indian agricultural economist.
Estimate profitability for cultivating "${commodity.trim()}" in "${state.trim() || "India"}" during its ideal sowing and harvesting period.
Market context:
- Today's Date: ${addDaysIso(baseDate, 0)}
- Current Live Modal Price: ₹${anchorPrice}/quintal
- Historical Average Modal Price: ₹${Math.round(avgModalPrice || anchorPrice)}/quintal
- Projection Data: ${forecastSnippet}

Calculate realistic cultivation costs PER HECTARE accounting for crop duration (longer-ripening crops consume more irrigation, power, monitoring, and land holding costs), seeds, fertilizers/NPK, pesticides/weeding, and labor/harvesting.

Return ONLY valid JSON matching this exact schema:
{
  "idealSowingWindow": "e.g., Mid Oct – Mid Nov",
  "idealHarvestWindow": "e.g., Late Feb – Late Mar",
  "idealSowingDate": "YYYY-MM-DD",
  "idealHarvestDate": "YYYY-MM-DD",
  "durationDays": 120,
  "expectedYieldQtPerHectare": 38,
  "projectedHarvestPricePerQt": ${defaultHarvestPrice},
  "costBreakdownPerHectare": {
    "seedsAndPlanting": 6500,
    "fertilizersAndNutrients": 11000,
    "irrigationAndPower": 8500,
    "pesticidesAndWeeding": 5000,
    "laborAndHarvesting": 14000,
    "durationAndHolding": 6000
  },
  "explanation": "2-3 concrete sentences explaining why the AI believes in this sowing/harvest period, projected harvest price, and expected margin.",
  "keyFactors": [
    "Reason 1: Seasonal mandi supply/demand & harvest arrival timing in this state",
    "Reason 2: Price trend signal from the live mandi data or generated forecast",
    "Reason 3: Regional climate/soil suitability and realistic expected yield driver",
    "Reason 4: Key cultivation cost, irrigation, or duration-linked risk affecting profit"
  ],
  "confidence": "medium"
}

Rules:
- idealSowingDate must be on or after ${addDaysIso(baseDate, 0)} in YYYY-MM-DD format.
- idealHarvestDate must be strictly after idealSowingDate by roughly durationDays.
- All costBreakdownPerHectare values must be realistic positive INR integers per hectare.
- expectedYieldQtPerHectare must be a realistic Indian yield for ${commodity.trim()}.`;

    const result = await model.generateContent(prompt + languageDirective(req));
    const parsed = JSON.parse(result.response.text().trim()) as Record<string, unknown>;
    const todayIso = addDaysIso(baseDate, 0);
    let sowing = validDate(parsed.idealSowingDate, fallbackSowing);
    if (sowing < todayIso) sowing = fallbackSowing;
    const rawDuration = Math.max(
      30,
      Math.min(365, Math.round(Number(parsed.durationDays) || fallbackDuration))
    );
    const sowingObj = new Date(`${sowing}T00:00:00`);
    let harvest = validDate(
      parsed.idealHarvestDate,
      addDaysIso(sowingObj, rawDuration)
    );
    if (harvest <= sowing) {
      harvest = addDaysIso(sowingObj, rawDuration);
    }
    const computedDuration = Math.max(
      30,
      Math.round(
        (new Date(`${harvest}T00:00:00`).getTime() - sowingObj.getTime()) /
          (1000 * 60 * 60 * 24)
      )
    );
    const rawCost = (parsed.costBreakdownPerHectare || {}) as Record<string, unknown>;
    const numPos = (val: unknown, fb: number) => {
      const n = Number(val);
      return Number.isFinite(n) && n > 0 ? Math.round(n) : fb;
    };

    const output = buildResult({
      idealSowingWindow: String(parsed.idealSowingWindow || demoFallback.idealSowingWindow),
      idealHarvestWindow: String(parsed.idealHarvestWindow || demoFallback.idealHarvestWindow),
      idealSowingDate: sowing,
      idealHarvestDate: harvest,
      durationDays: computedDuration,
      expectedYieldQtPerHectare: Math.max(
        2,
        Math.min(1200, Number(parsed.expectedYieldQtPerHectare) || 32)
      ),
      projectedHarvestPricePerQt: numPos(
        parsed.projectedHarvestPricePerQt,
        defaultHarvestPrice
      ),
      costBreakdownPerHectare: {
        seedsAndPlanting: numPos(rawCost.seedsAndPlanting, 6500),
        fertilizersAndNutrients: numPos(rawCost.fertilizersAndNutrients, 9500),
        irrigationAndPower: numPos(rawCost.irrigationAndPower, 7200),
        pesticidesAndWeeding: numPos(rawCost.pesticidesAndWeeding, 4800),
        laborAndHarvesting: numPos(rawCost.laborAndHarvesting, 12000),
        durationAndHolding: numPos(rawCost.durationAndHolding, 5500),
      },
      explanation: String(parsed.explanation || demoFallback.explanation),
      keyFactors: Array.isArray(parsed.keyFactors)
        ? parsed.keyFactors.map(String).filter(Boolean).slice(0, 4)
        : demoFallback.keyFactors,
      confidence: String(parsed.confidence || "medium"),
      isDemo: false,
    });

    return res.json(output);
  } catch (error) {
    console.error("Crop profit projection error:", error);
    return res.json(demoFallback);
  }
});

app.post("/api/most-successful-crop", async (req, res) => {
  const { state = "" } = (req.body ?? {}) as { state?: string };
  const cleanState = state.trim();

  if (!cleanState) {
    return res.status(400).json({ error: "State is required." });
  }

  if (!genAI) {
    return res.status(500).json({
      error:
        "GEMINI_API_KEY is not configured in .env. Add it and restart npm run server to use AI profit analysis.",
    });
  }

  const todayIso = new Date().toISOString().slice(0, 10);
  const currentMonth = new Date().getMonth() + 1;
  const season =
    currentMonth >= 6 && currentMonth <= 10
      ? "Kharif"
      : currentMonth >= 11 || currentMonth <= 2
        ? "Rabi"
        : "Zaid";

  // Pull live data.gov.in commodity averages for this state (uses 10-min cache when warm)
  const liveSummaries: Array<{
    commodity: string;
    latestModalPrice: number;
    avgModalPrice: number;
    minPrice: number;
    maxPrice: number;
    recordCount: number;
    latestDate: string;
  }> = [];

  try {
    const { records } = await fetchStateMarketRecords(cleanState);
    const grouped = new Map<string, NormalizedMarketRecord[]>();
    for (const r of records) {
      const list = grouped.get(r.commodity) ?? [];
      list.push(r);
      grouped.set(r.commodity, list);
    }

    for (const [commodity, rows] of grouped.entries()) {
      rows.sort((a, b) => b.timestamp - a.timestamp);
      const modals = rows.map((r) => r.modalPrice);
      const avgModal = Math.round(
        modals.reduce((s, n) => s + n, 0) / (modals.length || 1)
      );
      const mins = rows.map((r) => r.minPrice ?? r.modalPrice);
      const maxs = rows.map((r) => r.maxPrice ?? r.modalPrice);
      liveSummaries.push({
        commodity,
        latestModalPrice: Math.round(rows[0].modalPrice),
        avgModalPrice: avgModal,
        minPrice: Math.round(Math.min(...mins)),
        maxPrice: Math.round(Math.max(...maxs)),
        recordCount: rows.length,
        latestDate: rows[0].updatedAt,
      });
    }
    liveSummaries.sort((a, b) => b.recordCount - a.recordCount);
  } catch (err) {
    console.warn("Could not load live mandi rates for profit ranking:", err);
  }

  // Convert CROP_PROFILES reference benchmarks from per-acre to per-hectare (1 ha = 2.47105 ac)
  const AC_TO_HA = 2.47105;
  const referenceProfiles = CROP_PROFILES.map((p) => ({
    crop: p.crop,
    season: p.season,
    typicalStates: p.states,
    benchmarkYieldQtPerHa: Math.round(p.yieldQuintalsPerAcre * AC_TO_HA * 10) / 10,
    benchmarkCostInrPerHa: Math.round(p.costPerAcre * AC_TO_HA),
    benchmarkPriceInrPerQt: p.fallbackPricePerQuintal,
  }));

  try {
    const model = genAI.getGenerativeModel({
      model: "gemini-3.5-flash-lite",
      generationConfig: { responseMimeType: "application/json" },
    });

    const prompt = `You are an expert Indian agricultural economist.
Today's date: ${todayIso} (${season} season).
Target state: ${cleanState}, India.

Live data.gov.in APMC mandi rates in ${cleanState} (top 25 commodities by record count, INR per quintal):
${JSON.stringify(liveSummaries.slice(0, 25))}

Reference Indian crop economics converted to PER HECTARE (1 hectare = 2.47105 acres):
${JSON.stringify(referenceProfiles)}

Task:
Answer: "The most successful crop of today?"
Determine which 5 crops harvested RIGHT NOW in ${cleanState} (${season} season, ${todayIso}) would generate the HIGHEST net profit per HECTARE:
  Net Profit / Hectare = (Projected Harvest Price per Quintal × Estimated Yield in Quintals per Hectare) − Estimated Cultivation Cost per Hectare

Guidelines:
- Prefer crops that are agronomically realistic to harvest in ${cleanState} around ${todayIso} and prioritize live data.gov.in commodities when available.
- Set dataSource to "live" when liveModalPricePerQuintal comes from the live data.gov.in list above, otherwise "ai-estimated" with liveModalPricePerQuintal: null.
- IMPORTANT — Realistic, itemized cultivation cost PER HECTARE:
  Cultivation cost MUST explicitly account for:
  1. "seedsAndPlanting": seeds/saplings/tubers & nursery/sowing preparation (INR/ha)
  2. "fertilizersAndNutrients": basal & top-dress NPK, urea, DAP, MOP, micronutrients, FYM/organic manure scaled to nutrient demand (INR/ha)
  3. "irrigationAndPower": water charges, electricity/diesel pumping, drip/canal maintenance scaled to water need AND crop ripening duration (INR/ha)
  4. "pesticidesAndWeeding": herbicides, insecticides, fungicides, manual weeding rounds (INR/ha)
  5. "laborAndHarvesting": transplanting, interculture, harvesting, grading, bagging, transport to mandi (INR/ha)
  6. "durationAndHolding": extra upkeep, field-lock/land opportunity cost, crop monitoring, and working-capital interest proportional to "durationDays" (longer-ripening crops like Sugarcane/Cotton/Tur cost significantly more than 90-day crops like Potato or leafy vegetables)
- Provide accurate "durationDays" (typical days from sowing to harvest/ripening in ${cleanState}).
- Keep yields realistic per hectare for Indian farming in ${cleanState}.
- Projected harvest price should reflect current momentum and realistic near-term market demand in INR/quintal.
- Make sure rankings has exactly 5 distinct crops, sorted roughly highest-profit first.
- Do NOT mention rank numbers (#1, #2, etc.) or rupee profit/ROI totals inside each crop's "reasoning" field — keep "reasoning" focused strictly on that crop's demand, arrivals, seasonality, and cost/yield drivers.

Return ONLY valid JSON with this exact schema:
{
  "assumptions": [
    "Short assumption 1 (e.g. standard irrigated yield / input cost basis)",
    "Short assumption 2 (e.g. mandi pricing basis / seasonality)"
  ],
  "rankings": [
    {
      "crop": "Crop Name",
      "season": "Rabi" | "Kharif" | "Zaid",
      "durationDays": 120,
      "dataSource": "live" | "ai-estimated",
      "liveModalPricePerQuintal": 0,
      "projectedHarvestPricePerQuintal": 0,
      "estimatedYieldQuintalsPerHectare": 0,
      "costBreakdown": {
        "seedsAndPlanting": 0,
        "fertilizersAndNutrients": 0,
        "irrigationAndPower": 0,
        "pesticidesAndWeeding": 0,
        "laborAndHarvesting": 0,
        "durationAndHolding": 0
      },
      "confidence": "low" | "medium" | "high",
      "reasoning": "1 crisp sentence explaining this crop's market outlook and resource/duration margin drivers (no rank numbers or calculated rupee profit totals)."
    }
  ]
}`;

    const result = await model.generateContent(prompt + languageDirective(req));
    const raw = result.response.text().trim();
    const parsed = JSON.parse(raw) as {
      assumptions?: string[];
      rankings?: Array<{
        crop?: string;
        season?: string;
        durationDays?: number;
        dataSource?: "live" | "ai-estimated";
        liveModalPricePerQuintal?: number | null;
        projectedHarvestPricePerQuintal?: number;
        estimatedYieldQuintalsPerHectare?: number;
        estimatedCultivationCostPerHectare?: number;
        costBreakdown?: {
          seedsAndPlanting?: number;
          fertilizersAndNutrients?: number;
          irrigationAndPower?: number;
          pesticidesAndWeeding?: number;
          laborAndHarvesting?: number;
          durationAndHolding?: number;
        };
        confidence?: "low" | "medium" | "high";
        reasoning?: string;
      }>;
    };

    const computedRankings = (parsed.rankings ?? [])
      .map((item) => {
        const projectedPrice = Math.max(
          1,
          Math.round(Number(item.projectedHarvestPricePerQuintal) || 0)
        );
        const yieldHa = Math.max(
          0.1,
          Math.round((Number(item.estimatedYieldQuintalsPerHectare) || 0) * 10) / 10
        );
        const durationDays = Math.max(
          30,
          Math.min(540, Math.round(Number(item.durationDays) || 120))
        );

        const cb = item.costBreakdown ?? {};
        const costBreakdown = {
          seedsAndPlanting: Math.max(0, Math.round(Number(cb.seedsAndPlanting) || 0)),
          fertilizersAndNutrients: Math.max(
            0,
            Math.round(Number(cb.fertilizersAndNutrients) || 0)
          ),
          irrigationAndPower: Math.max(
            0,
            Math.round(Number(cb.irrigationAndPower) || 0)
          ),
          pesticidesAndWeeding: Math.max(
            0,
            Math.round(Number(cb.pesticidesAndWeeding) || 0)
          ),
          laborAndHarvesting: Math.max(
            0,
            Math.round(Number(cb.laborAndHarvesting) || 0)
          ),
          durationAndHolding: Math.max(
            0,
            Math.round(Number(cb.durationAndHolding) || 0)
          ),
        };
        const breakdownSum =
          costBreakdown.seedsAndPlanting +
          costBreakdown.fertilizersAndNutrients +
          costBreakdown.irrigationAndPower +
          costBreakdown.pesticidesAndWeeding +
          costBreakdown.laborAndHarvesting +
          costBreakdown.durationAndHolding;

        const costHa = Math.max(
          1,
          breakdownSum > 0
            ? breakdownSum
            : Math.round(Number(item.estimatedCultivationCostPerHectare) || 0)
        );
        const revenueHa = Math.round(projectedPrice * yieldHa);
        const profitHa = Math.round(revenueHa - costHa);
        const profitPerDayPerHectare = Math.round(profitHa / durationDays);
        const roiPct = Math.round((profitHa / costHa) * 1000) / 10;

        const hasLivePrice =
          item.dataSource === "live" &&
          typeof item.liveModalPricePerQuintal === "number" &&
          item.liveModalPricePerQuintal > 0;

        return {
          crop: String(item.crop ?? "Unknown").trim(),
          season: String(item.season ?? season),
          durationDays,
          dataSource: hasLivePrice ? ("live" as const) : ("ai-estimated" as const),
          liveModalPricePerQuintal: hasLivePrice
            ? Math.round(item.liveModalPricePerQuintal as number)
            : null,
          projectedHarvestPricePerQuintal: projectedPrice,
          estimatedYieldQuintalsPerHectare: yieldHa,
          estimatedCultivationCostPerHectare: costHa,
          costBreakdown,
          projectedRevenuePerHectare: revenueHa,
          projectedProfitPerHectare: profitHa,
          profitPerDayPerHectare,
          roiPct,
          confidence:
            item.confidence === "high" || item.confidence === "low"
              ? item.confidence
              : ("medium" as const),
          reasoning: String(item.reasoning ?? "").trim(),
        };
      })
      .filter((r) => r.crop && r.projectedHarvestPricePerQuintal > 0)
      .sort((a, b) => b.projectedProfitPerHectare - a.projectedProfitPerHectare);

    if (computedRankings.length === 0) {
      return res.status(502).json({
        error: "Gemini did not return valid crop profitability rankings.",
      });
    }

    const winner = computedRankings[0];
    const runnerUp = computedRankings[1];
    const leadClause = runnerUp
      ? `, edging out ${runnerUp.crop} by ₹${(
          winner.projectedProfitPerHectare - runnerUp.projectedProfitPerHectare
        ).toLocaleString("en-IN")}/ha`
      : "";

    const explanation =
      `Over a ~${winner.durationDays}-day cycle at a projected ₹${winner.projectedHarvestPricePerQuintal.toLocaleString("en-IN")}/qt and ` +
      `${winner.estimatedYieldQuintalsPerHectare} qt/ha yield ` +
      `(₹${winner.projectedRevenuePerHectare.toLocaleString("en-IN")}/ha revenue minus ` +
      `₹${winner.estimatedCultivationCostPerHectare.toLocaleString("en-IN")}/ha itemized cultivation cost), ` +
      `${winner.crop} leads ${cleanState} today with an estimated ` +
      `₹${winner.projectedProfitPerHectare.toLocaleString("en-IN")}/ha net profit ` +
      `(₹${winner.profitPerDayPerHectare.toLocaleString("en-IN")}/ha/day, ${winner.roiPct}% ROI)${leadClause}.` +
      (winner.reasoning ? ` ${winner.reasoning}` : "");

    return res.json({
      source: "gemini",
      state: cleanState,
      date: todayIso,
      season,
      winner,
      rankings: computedRankings,
      explanation,
      assumptions: Array.isArray(parsed.assumptions) ? parsed.assumptions : [],
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Most successful crop error:", error);
    return res.status(502).json({
      error:
        error instanceof Error
          ? error.message
          : "Gemini could not calculate the most successful crop right now.",
    });
  }
});

app.post("/api/farm-log-summary", async (req, res) => {
  const { entries = [], location = "India" } = req.body as {
    entries?: Array<{
      crop?: string;
      activity?: string;
      date?: string;
      plotNote?: string;
      notes?: string;
      status?: string;
    }>;
    location?: string;
  };

  if (!Array.isArray(entries) || entries.length === 0) {
    return res.status(400).json({ error: "No farm log entries provided." });
  }

  const completed = entries.filter((e) => e.status === "Completed");
  const scheduled = entries.filter((e) => e.status !== "Completed");
  const crops = Array.from(
    new Set(entries.map((e) => String(e.crop || "").trim()).filter(Boolean))
  );
  const byActivity = new Map<string, number>();
  for (const e of entries) {
    const k = String(e.activity || "Other");
    byActivity.set(k, (byActivity.get(k) ?? 0) + 1);
  }
  const activitySummaryText = Array.from(byActivity.entries())
    .map(([k, v]) => `${k}: ${v}`)
    .join(", ");

  const todayIso = new Date().toISOString().slice(0, 10);
  const overdue = scheduled.filter(
    (e) => typeof e.date === "string" && e.date < todayIso
  );

  const buildFallback = () => ({
    overview: `You have ${entries.length} logged farm activities across ${crops.length || 1} crop(s) (${completed.length} completed, ${scheduled.length} scheduled) in ${location}. Activity breakdown: ${activitySummaryText}.`,
    highlights: [
      `${completed.length} task(s) completed out of ${entries.length} total logged entries.`,
      crops.length > 0
        ? `Active crops tracked: ${crops.slice(0, 6).join(", ")}.`
        : "No crop tags recorded yet.",
      `Most frequent activity: ${
        Array.from(byActivity.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "N/A"
      }.`,
    ],
    suggestions: [
      overdue.length > 0
        ? `Review ${overdue.length} overdue scheduled task(s) and mark them completed or reschedule.`
        : "Keep updating task statuses after field visits so your summary stays accurate.",
      !byActivity.has("Irrigation")
        ? "Consider logging irrigation dates to monitor water balance alongside rain forecasts."
        : "Pair scheduled irrigation entries with local rain forecasts to avoid waterlogging.",
      !byActivity.has("Weeding") && !byActivity.has("Spraying")
        ? "Schedule regular scouting, weeding, or preventive pest checks during early vegetative growth."
        : "Keep notes on input quantities and field observations after spraying or weeding.",
    ],
    risks:
      overdue.length > 0
        ? [`${overdue.length} scheduled task(s) are past their planned date (${overdue.map((o) => `${o.crop} ${o.activity}`).slice(0, 3).join(", ")}).`]
        : ["No immediate overdue-task risks detected in the current log."],
    nextPriority:
      scheduled.length > 0
        ? `Prioritize ${scheduled[0].activity} for ${scheduled[0].crop} (${scheduled[0].date || "upcoming"}).`
        : "Log your next sowing, irrigation, or scouting activity to stay ahead this season.",
    isDemo: true,
  });

  try {
    const model = genAI.getGenerativeModel({
      model: "gemini-3.5-flash-lite",
      generationConfig: { responseMimeType: "application/json" },
    });

    const prompt = `You are a practical Indian agronomist reviewing a farmer's activity log.
Location: ${location}
Today's date: ${todayIso}
${languageDirective(req)}

Farm Log Entries (${entries.length} total, ${completed.length} completed, ${scheduled.length} scheduled, ${overdue.length} overdue):
${JSON.stringify(entries.slice(0, 60))}

Provide a concise, helpful, actionable summary and suggestions based ONLY on these entries and general best agronomic practices for ${location}.
Return ONLY valid JSON with this exact schema:
{
  "overview": "2-3 sentence summary of what the farmer has done and what is coming up.",
  "highlights": ["3 concise observations / patterns from the log"],
  "suggestions": ["3-4 concrete, practical agronomic next steps tailored to the logged crops and activities"],
  "risks": ["1-3 overdue tasks, activity gaps (e.g. missing weeding/irrigation/scouting), or timing cautions"],
  "nextPriority": "One clear top action for the farmer to focus on next."
}`;

    const result = await model.generateContent(prompt);
    const text = result.response.text();
    const parsed = JSON.parse(text) as {
      overview?: string;
      highlights?: string[];
      suggestions?: string[];
      risks?: string[];
      nextPriority?: string;
    };

    return res.json({
      overview: String(parsed.overview ?? buildFallback().overview),
      highlights: Array.isArray(parsed.highlights)
        ? parsed.highlights.map(String).slice(0, 5)
        : buildFallback().highlights,
      suggestions: Array.isArray(parsed.suggestions)
        ? parsed.suggestions.map(String).slice(0, 6)
        : buildFallback().suggestions,
      risks: Array.isArray(parsed.risks)
        ? parsed.risks.map(String).slice(0, 4)
        : buildFallback().risks,
      nextPriority: String(parsed.nextPriority ?? buildFallback().nextPriority),
      isDemo: false,
    });
  } catch (error) {
    console.warn("Farm log summary fallback:", error);
    return res.json(buildFallback());
  }
});

app.post("/api/disease-detailed-analysis", async (req, res) => {
  const {
    cropName = "",
    disease = "",
    pathogen = "",
    severity = "",
    recommendedAction = "",
    organicSteps = [],
    chemicalSteps = [],
    location = "India",
  } = req.body as {
    cropName?: string;
    disease?: string;
    pathogen?: string;
    severity?: string;
    recommendedAction?: string;
    organicSteps?: string[];
    chemicalSteps?: string[];
    location?: string;
  };
  const cleanCrop = typeof cropName === "string" ? cropName.trim() : "";

  if (!disease.trim()) {
    return res.status(400).json({ error: "Disease name is required." });
  }

  const buildFallback = () => ({
    disease,
    pathogen,
    causeSummary: `${disease}${pathogen ? ` (caused by ${pathogen})` : ""} establishes when susceptible leaf tissue stays wet for extended periods under favorable temperatures. Initial spores or cells germinate on the leaf surface, enter through stomata or tiny wounds, and rapidly multiply inside plant tissue—disrupting photosynthesis and weakening stems or fruits.`,
    pathogenBiology: `${pathogen || "This plant pathogen"} typically survives between growing seasons in infected crop residues left in or on the soil surface, volunteer host plants, weed reservoirs, or contaminated seeds/transplants. Under warm, humid conditions it activates and releases fresh spores or inoculum every few days.`,
    spreadMechanism:
      "Spreads rapidly through rain splash, overhead sprinkler irrigation, wind-borne spores, damp pruning tools, worker clothing moving through wet rows, and in some cases insect vectors. Moving from lower leaves upward is the most common progression.",
    symptomProgression: [
      "Early stage: Small, isolated spots, water-soaked specks, or faint yellowing appear on lower or shaded inner leaves.",
      "Moderate stage: Lesions enlarge with defined halos or concentric rings; neighboring leaves begin showing similar spots and slight curling.",
      "Severe stage: Spots merge into large blighted patches, leaves turn brown/dry and drop prematurely, exposing stems and fruit.",
      "Yield impact: Reduced leaf area cuts photosynthesis, lowering fruit size, quality, and marketable yield significantly if unchecked.",
    ],
    environmentalTriggers: [
      "Prolonged leaf wetness (>6–8 hours) from morning dew, fog, or late-evening overhead watering.",
      "High relative humidity (above 75–80%) combined with moderate-to-warm day temperatures.",
      "Dense plant spacing, poor staking, or heavy weed growth blocking airflow and sunlight.",
      "Excessive nitrogen fertilization producing overly soft, lush foliage prone to infection.",
      "Continuous mono-cropping without rotating away from related host crops for 2–3 seasons.",
    ],
    immediateActions: [
      "Flag and inspect the most affected rows first so you know how far the outbreak has spread.",
      "Prune heavily infected lower leaves into a sealed bag during dry midday hours—never leave clippings in the furrow.",
      "Stop overhead watering immediately and avoid working in the field while leaves are wet with dew or rain.",
      "Sanitize shears and hands with diluted disinfectant or soapy water between rows.",
    ],
    cureSummary:
      recommendedAction ||
      "Recovery requires breaking the disease cycle in two steps: remove the worst infected foliage immediately to drop inoculum pressure, then apply well-timed protective/curative sprays covering both upper and lower leaf surfaces.",
    organicCureSteps:
      Array.isArray(organicSteps) && organicSteps.length > 0
        ? [
            ...organicSteps,
            "Spray during cool early morning or late evening (never midday sun) and add a gentle biological sticker so coverage lasts longer.",
            "Repeat bio-fungicide/neem applications every 7 days during humid weather, or every 10–14 days once foliage dries out.",
          ]
        : [
            "Remove and destroy heavily diseased lower foliage away from irrigation channels and compost piles.",
            "Apply cold-pressed neem oil (3–5 ml/L water with mild soap emulsifier) thoroughly on both sides of leaves in cool hours.",
            "Use Trichoderma viride or Bacillus subtilis bio-fungicide soil drench/foliar spray to suppress pathogen load naturally.",
            "Repeat bio-spray every 7–10 days while humid or rainy conditions continue, inspecting new growth after each round.",
          ],
    chemicalCureSteps:
      Array.isArray(chemicalSteps) && chemicalSteps.length > 0
        ? [
            ...chemicalSteps,
            "Use calibrated nozzles for fine, even coverage on the undersides of leaves where spores establish first.",
            "Alternate between fungicides with different FRAC/mode-of-action groups on consecutive sprays to prevent resistance.",
          ]
        : [
            "If infection crosses 10–15% leaf area, apply a label-approved protectant/curative fungicide registered for this exact crop and disease.",
            "Spray calmly in low-wind hours (early morning or late afternoon) ensuring complete underside coverage without runoff.",
            "Alternate chemical mode-of-action classes between consecutive sprays (typically 7–14 day interval depending on product label).",
            "Strictly observe the product's Pre-Harvest Interval (PHI) before harvesting any produce for sale or consumption.",
          ],
    safetyPrecautions: [
      "Always wear gloves, long sleeves, eye protection, and a mask while mixing or spraying concentrates.",
      "Spray late in the afternoon/evening when honeybees and pollinators are inactive.",
      "Do not mix unverified chemicals together; follow exact label dosage and safe water-source buffer zones.",
      "Store all unopened and leftover treatments locked away from children, food, and livestock.",
    ],
    preventionMeasures: [
      "Transition to drip or furrow irrigation and water early in the morning so foliage dries before noon.",
      "Widen row and plant spacing, stake tall plants, and prune lower leaves touching the soil.",
      "Apply balanced NPK fertilization based on soil health—avoid excessive late nitrogen.",
      "Use clean, certified, disease-free seed or healthy nursery seedlings; treat seeds with Trichoderma before sowing.",
      "Mulch around the base of plants with clean straw or plastic mulch to stop soil-borne spores from splashing onto leaves.",
      "Choose locally recommended disease-tolerant or resistant varieties for the next planting season.",
    ],
    resistantManagement:
      "Rotate with non-host crops (e.g., cereals, pulses, or brassicas depending on crop family) for at least 2–3 seasons. Immediately after harvest, collect and remove infected stalks/leaves and deep-plow cleanly so the pathogen cannot overwinter.",
    monitoringSchedule:
      "Scout 10–15 random plants across the field every 3 days during humid/rainy weeks and weekly during dry weather. Look for fresh spots stopping on new upper shoots as the clearest sign that treatment is working.",
    isDemo: true,
  });

  try {
    const model = genAI.getGenerativeModel({
      model: "gemini-3.5-flash-lite",
      generationConfig: { responseMimeType: "application/json" },
    });

    const prompt = `You are a senior Indian plant pathologist and ICAR-aligned crop advisor writing an IN-DEPTH field diagnostic report.
${cleanCrop ? `Crop: ${cleanCrop}\n` : ""}Disease: ${disease}
Pathogen: ${pathogen || "Not specified"}
Observed severity: ${severity || "Not specified"}
Region: ${location}
Initial recommended action: ${recommendedAction || "None"}
${languageDirective(req)}

Write a thoroughly detailed, practical, scientifically accurate report covering:
1. Root cause, pathogen biology/overwintering, exact spread mechanisms, symptom progression stages (Early -> Moderate -> Severe -> Yield Impact), and environmental triggers.
2. Immediate 24-48 hour triage actions, cure overview, detailed organic/biological cure protocol (with realistic timing/coverage tips), detailed label-safe chemical cure protocol (active class/rotation/PHI guidance without reckless dosing), and PPE/pollinator safety precautions.
3. Comprehensive prevention measures, crop rotation & field sanitation strategy, and a concrete monitoring/recovery schedule.

Return ONLY valid JSON with this exact schema:
{
  "causeSummary": "3-4 rich sentences explaining the root cause and infection mechanism.",
  "pathogenBiology": "2-3 sentences on the organism, how it survives off-season, and how it reproduces.",
  "spreadMechanism": "2-3 sentences detailing every major transmission pathway in the field.",
  "symptomProgression": ["Early stage: ...", "Moderate stage: ...", "Severe stage: ...", "Yield impact: ..."],
  "environmentalTriggers": ["4-5 specific weather, soil, spacing, or nutrition triggers"],
  "immediateActions": ["3-4 urgent 24-48 hour triage steps"],
  "cureSummary": "2-3 sentences explaining the overall curative strategy.",
  "organicCureSteps": ["4-5 detailed step-by-step organic/biological cure actions with timing/coverage guidance"],
  "chemicalCureSteps": ["3-4 detailed label-safe chemical treatment steps (mentioning class/timing/FRAC rotation/PHI)"],
  "safetyPrecautions": ["3-4 PPE, pollinator, and handling safety notes"],
  "preventionMeasures": ["5-6 actionable long-term prevention measures"],
  "resistantManagement": "2-3 sentences covering crop rotation cycle and post-harvest sanitation.",
  "monitoringSchedule": "2-3 sentences giving scouting cadence and clear signs of recovery."
}`;

    const result = await model.generateContent(prompt);
    const parsed = JSON.parse(result.response.text()) as Record<string, unknown>;
    const fb = buildFallback();
    const asArr = (val: unknown, fallbackArr: string[], max = 6) =>
      Array.isArray(val) && val.length > 0
        ? val.map(String).slice(0, max)
        : fallbackArr;

    return res.json({
      disease,
      pathogen,
      causeSummary: String(parsed.causeSummary ?? fb.causeSummary),
      pathogenBiology: String(parsed.pathogenBiology ?? fb.pathogenBiology),
      spreadMechanism: String(parsed.spreadMechanism ?? fb.spreadMechanism),
      symptomProgression: asArr(parsed.symptomProgression, fb.symptomProgression, 5),
      environmentalTriggers: asArr(parsed.environmentalTriggers, fb.environmentalTriggers, 6),
      immediateActions: asArr(parsed.immediateActions, fb.immediateActions, 5),
      cureSummary: String(parsed.cureSummary ?? fb.cureSummary),
      organicCureSteps: asArr(parsed.organicCureSteps, fb.organicCureSteps, 6),
      chemicalCureSteps: asArr(parsed.chemicalCureSteps, fb.chemicalCureSteps, 5),
      safetyPrecautions: asArr(parsed.safetyPrecautions, fb.safetyPrecautions, 5),
      preventionMeasures: asArr(parsed.preventionMeasures, fb.preventionMeasures, 7),
      resistantManagement: String(
        parsed.resistantManagement ?? fb.resistantManagement
      ),
      monitoringSchedule: String(
        parsed.monitoringSchedule ?? fb.monitoringSchedule
      ),
      isDemo: false,
    });
  } catch (error) {
    console.warn("Disease detailed analysis fallback:", error);
    return res.json(buildFallback());
  }
});

app.use("/api", (_req, res) => {
  res.status(404).json({ error: "API endpoint not found" });
});

app.use(
  (
    err: { type?: string; status?: number; message?: string },
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction
  ) => {
    if (err.type === "entity.too.large") {
      return res.status(413).json({ error: "Payload too large (max 15MB)" });
    }
    if (err instanceof SyntaxError && err.status === 400) {
      return res.status(400).json({ error: "Invalid JSON request body" });
    }
    console.error("Unhandled server error:", err.message || err);
    return res.status(500).json({ error: "Internal server error" });
  }
);

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.join(__dirname, "../dist");
const indexHtmlPath = path.join(distDir, "index.html");
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir, { maxAge: "1d" }));
}
app.get("/{*splat}", (_req, res) => {
  if (!fs.existsSync(indexHtmlPath)) {
    return res
      .status(503)
      .send("Frontend build not found. Run `npm run build` before starting the server.");
  }
  return res.sendFile(indexHtmlPath);
});

const missingEnv: string[] = [];
if (!GEMINI_API_KEY) missingEnv.push("GEMINI_API_KEY");
if (!MARKET_API_KEY) missingEnv.push("MARKET_API_KEY");
if (!MARKET_RESOURCE_ID) missingEnv.push("MARKET_RESOURCE_ID");
if (missingEnv.length > 0) {
  console.warn(`Missing env vars (demo/fallback mode active for affected features): ${missingEnv.join(", ")}`);
}

const PORT = Number(process.env.PORT) || 3001;
const server = app.listen(PORT, "0.0.0.0", () => {
  console.log(`Agronomy server listening on port ${PORT}`);
});

const shutdown = (signal: string) => {
  console.log(`${signal} received, shutting down gracefully...`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 10000).unref();
};
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
