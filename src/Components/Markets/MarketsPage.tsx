import { useState, useEffect, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { CROP_DATABASE } from "../../data/agriData";
import { useLocationContext } from "../../context/LocationContext";
import {
  getMarketTrends,
  getMarketForecast,
  getMostSuccessfulCrop,
} from "../../utils/cropMarket";
import type {
  MarketTrendsResponse,
  MarketForecastResponse,
  MarketTrendPoint,
  MostSuccessfulCropResponse,
} from "../../types/cropMarket";
import AutocompleteInput from "../common/AutocompleteInput";
import SpeakButton from "../common/SpeakButton";
import { useAutoTranslateAi } from "../../hooks/useAutoTranslateAi";

const PAGE_SIZE = 10;
type RangePreset = "7D" | "14D" | "30D" | "90D" | "ALL" | "CUSTOM";

function parseDateMs(raw: string): number {
  const dmy = raw.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) {
    return new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1])).getTime();
  }
  const iso = new Date(raw).getTime();
  return Number.isNaN(iso) ? 0 : iso;
}

function toInputDate(ms: number): string {
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatShortDate(raw: string): string {
  const dmy = raw.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) {
    const parsed = new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1]));
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
    }
  }
  const iso = new Date(raw);
  if (!Number.isNaN(iso.getTime())) {
    return iso.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  }
  return raw;
}

function MarketsPage() {
  const { t } = useTranslation("markets");
  const [searchParams] = useSearchParams();
  const initialCrop = searchParams.get("crop")?.trim() || "Paddy";
  const { place } = useLocationContext();
  const [query, setQuery] = useState(initialCrop);
  const [selectedCrop, setSelectedCrop] = useState(initialCrop);
  const [data, setData] = useState<MarketTrendsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    const paramCrop = searchParams.get("crop")?.trim();
    if (paramCrop && paramCrop !== selectedCrop) {
      setQuery(paramCrop);
      setSelectedCrop(paramCrop);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  // User-controlled time scale
  const [rangePreset, setRangePreset] = useState<RangePreset>("ALL");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");

  // Gemini Forecast state
  const [horizonDays, setHorizonDays] = useState<7 | 14 | 30>(14);
  const [forecast, setForecast] = useState<MarketForecastResponse | null>(null);
  const [forecastLoading, setForecastLoading] = useState(false);
  const [forecastError, setForecastError] = useState<string | null>(null);

  // Sowing & Harvest Profit Projection state
  type CropProfitProjection = {
    commodity: string;
    state: string;
    usedForecastData: boolean;
    currentPricePerQt: number;
    projectedHarvestPricePerQt: number;
    idealSowingWindow: string;
    idealHarvestWindow: string;
    idealSowingDate: string;
    idealHarvestDate: string;
    durationDays: number;
    expectedYieldQtPerHectare: number;
    expectedYieldQtPerAcre: number;
    costBreakdownPerHectare: {
      seedsAndPlanting: number;
      fertilizersAndNutrients: number;
      irrigationAndPower: number;
      pesticidesAndWeeding: number;
      laborAndHarvesting: number;
      durationAndHolding: number;
    };
    totalCostPerHectare: number;
    totalCostPerAcre: number;
    projectedRevenuePerHectare: number;
    projectedRevenuePerAcre: number;
    projectedProfitPerHectare: number;
    projectedProfitPerAcre: number;
    roiPercent: number;
    breakEvenPricePerQt: number;
    explanation: string;
    keyFactors: string[];
    confidence: string;
    isDemo?: boolean;
  };
  const [profitProj, setProfitProj] = useState<CropProfitProjection | null>(null);
  useAutoTranslateAi(forecast, setForecast);
  useAutoTranslateAi(profitProj, setProfitProj);
  const [profitProjLoading, setProfitProjLoading] = useState(false);
  const [profitProjError, setProfitProjError] = useState<string | null>(null);
  const [profitAreaAcres, setProfitAreaAcres] = useState(1);

  const handleEstimateProfitProjection = async () => {
    if (!data || !data.stats) return;
    setProfitProjLoading(true);
    setProfitProjError(null);
    try {
      const todayIso = toInputDate(Date.now());
      const language = (localStorage.getItem("agronomy_lang") || "en").slice(0, 2);
      const res = await fetch("/api/crop-profit-projection", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-App-Language": language,
        },
        body: JSON.stringify({
          state: place.state,
          commodity: selectedCrop,
          currentModalPrice: data.stats.currentModalPrice || data.stats.avgModalPrice,
          avgModalPrice: data.stats.avgModalPrice,
          forecastPoints: forecast?.forecast ?? [],
          forecastTrend: forecast?.trendDirection ?? null,
          today: todayIso,
          language,
        }),
      });
      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errBody.error || "Could not estimate sowing & harvest profit.");
      }
      const result = (await res.json()) as CropProfitProjection;
      setProfitProj(result);
    } catch (err) {
      setProfitProj(null);
      setProfitProjError(
        err instanceof Error
          ? err.message
          : "Could not estimate sowing & harvest profit."
      );
    } finally {
      setProfitProjLoading(false);
    }
  };

  // "The most successful crop of today?" state
  const [bestCrop, setBestCrop] = useState<MostSuccessfulCropResponse | null>(
    null
  );
  useAutoTranslateAi(bestCrop, setBestCrop);
  const [bestCropLoading, setBestCropLoading] = useState(false);
  const [bestCropError, setBestCropError] = useState<string | null>(null);
  type CompareCardEntry = {
    crop: string;
    currentPricePerQuintal: number;
    projectedHarvestPricePerQuintal: number;
    estimatedYieldQuintalsPerHectare: number;
    estimatedCultivationCostPerHectare: number;
    projectedRevenuePerHectare: number;
    projectedProfitPerHectare: number;
    roiPct: number;
    durationDays: number;
    profitPerDayPerHectare: number;
    breakEvenPricePerQt?: number;
    idealSowingWindow?: string;
    idealHarvestWindow?: string;
    hasLivePrice: boolean;
    confidence?: string;
  };

  const [compareCrops, setCompareCrops] = useState<string[]>([]);
  const [compareQuery, setCompareQuery] = useState("");
  const [compareResults, setCompareResults] = useState<CompareCardEntry[]>([]);
  const [compareLoading, setCompareLoading] = useState(false);
  const [compareError, setCompareError] = useState<string | null>(null);
  useAutoTranslateAi(compareResults, setCompareResults);

  useEffect(() => {
    setBestCrop(null);
    setBestCropError(null);
    setCompareResults([]);
    setCompareError(null);
  }, [place.state]);

  const rankingToCompareEntry = (
    r: MostSuccessfulCropResponse["rankings"][number]
  ): CompareCardEntry => ({
    crop: r.crop,
    currentPricePerQuintal: r.liveModalPricePerQuintal ?? 0,
    projectedHarvestPricePerQuintal: r.projectedHarvestPricePerQuintal,
    estimatedYieldQuintalsPerHectare: r.estimatedYieldQuintalsPerHectare,
    estimatedCultivationCostPerHectare: r.estimatedCultivationCostPerHectare,
    projectedRevenuePerHectare: r.projectedRevenuePerHectare,
    projectedProfitPerHectare: r.projectedProfitPerHectare,
    roiPct: r.roiPct,
    durationDays: r.durationDays,
    profitPerDayPerHectare: r.profitPerDayPerHectare,
    hasLivePrice: r.dataSource === "live",
    confidence: r.confidence,
  });

  const addCompareCrop = (rawName: string) => {
    const trimmed = rawName.trim();
    if (!trimmed) return;
    setCompareError(null);
    setCompareQuery("");

    const exists = compareCrops.some(
      (c) => c.toLowerCase() === trimmed.toLowerCase()
    );
    if (exists) return;
    if (compareCrops.length >= 3) {
      setCompareError("You can compare up to 3 crops at a time. Remove one to add another.");
      return;
    }
    setCompareCrops((prev) => [...prev, trimmed]);

    const matchingRank = bestCrop?.rankings.find(
      (r) => r.crop.toLowerCase() === trimmed.toLowerCase()
    );
    if (matchingRank) {
      setCompareResults((prev) =>
        prev.some((e) => e.crop.toLowerCase() === trimmed.toLowerCase())
          ? prev
          : [...prev, rankingToCompareEntry(matchingRank)]
      );
    }
  };

  const removeCompareCrop = (name: string) => {
    setCompareError(null);
    setCompareCrops((prev) =>
      prev.filter((c) => c.toLowerCase() !== name.toLowerCase())
    );
    setCompareResults((prev) =>
      prev.filter((e) => e.crop.toLowerCase() !== name.toLowerCase())
    );
  };

  const handleRunCustomCompare = async (overrideList?: string[]) => {
    const list = (overrideList ?? compareCrops).slice(0, 3);
    if (list.length < 2) {
      setCompareError("Select at least 2 crops to compare side by side.");
      return;
    }
    setCompareLoading(true);
    setCompareError(null);
    try {
      const todayIso = toInputDate(Date.now());
      const language = (localStorage.getItem("agronomy_lang") || "en").slice(0, 2);
      const existingMap = new Map(
        compareResults.map((r) => [r.crop.toLowerCase(), r])
      );
      const entries = await Promise.all(
        list.map(async (crop): Promise<CompareCardEntry> => {
          const cached = existingMap.get(crop.toLowerCase());
          if (cached) return cached;

          const rankMatch = bestCrop?.rankings.find(
            (r) => r.crop.toLowerCase() === crop.toLowerCase()
          );
          if (rankMatch) return rankingToCompareEntry(rankMatch);

          const trend = await getMarketTrends(place.state, crop, "state").catch(
            () => null
          );
          const liveModal = trend?.stats?.currentModalPrice || 0;
          const liveAvg = trend?.stats?.avgModalPrice || 0;
          const res = await fetch("/api/crop-profit-projection", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-App-Language": language,
            },
            body: JSON.stringify({
              state: place.state,
              commodity: crop,
              currentModalPrice: liveModal || liveAvg,
              avgModalPrice: liveAvg,
              forecastPoints: [],
              forecastTrend: null,
              today: todayIso,
              language,
            }),
          });
          if (!res.ok) {
            const errBody = (await res.json().catch(() => ({}))) as {
              error?: string;
            };
            throw new Error(
              errBody.error || `Could not estimate profit for ${crop}.`
            );
          }
          const proj = (await res.json()) as CropProfitProjection;
          const days = Math.max(1, proj.durationDays || 1);
          return {
            crop: proj.commodity || crop,
            currentPricePerQuintal: proj.currentPricePerQt,
            projectedHarvestPricePerQuintal: proj.projectedHarvestPricePerQt,
            estimatedYieldQuintalsPerHectare: proj.expectedYieldQtPerHectare,
            estimatedCultivationCostPerHectare: proj.totalCostPerHectare,
            projectedRevenuePerHectare: proj.projectedRevenuePerHectare,
            projectedProfitPerHectare: proj.projectedProfitPerHectare,
            roiPct: proj.roiPercent,
            durationDays: days,
            profitPerDayPerHectare: Math.round(
              proj.projectedProfitPerHectare / days
            ),
            breakEvenPricePerQt: proj.breakEvenPricePerQt,
            idealSowingWindow: proj.idealSowingWindow,
            idealHarvestWindow: proj.idealHarvestWindow,
            hasLivePrice: liveModal > 0 || liveAvg > 0,
            confidence: proj.confidence,
          };
        })
      );
      setCompareResults(entries);
    } catch (err) {
      setCompareError(
        err instanceof Error
          ? err.message
          : "Could not compare selected crops."
      );
    } finally {
      setCompareLoading(false);
    }
  };

  const handleFindBestCrop = async () => {
    setBestCropLoading(true);
    setBestCropError(null);
    try {
      const res = await getMostSuccessfulCrop(place.state);
      setBestCrop(res);
    } catch (err) {
      setBestCrop(null);
      setBestCropError(
        err instanceof Error
          ? err.message
          : "Could not calculate today's most successful crop."
      );
    } finally {
      setBestCropLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError(null);
      setCurrentPage(1);
      setForecast(null);
      setForecastError(null);
      setProfitProj(null);
      setProfitProjError(null);
      try {
        const res = await getMarketTrends(place.state, selectedCrop, "state");
        if (!cancelled) {
          setData(res);
          setHoverIdx(null);
          if (res.timeSeries.length > 0) {
            const firstMs = parseDateMs(res.timeSeries[0].date);
            const lastMs = parseDateMs(
              res.timeSeries[res.timeSeries.length - 1].date
            );
            if (firstMs > 0) setCustomFrom(toInputDate(firstMs));
            if (lastMs > 0) setCustomTo(toInputDate(lastMs));
          }
        }
      } catch (err) {
        if (!cancelled) {
          setData(null);
          setError(
            err instanceof Error
              ? err.message
              : "Could not load live mandi prices."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [place.state, selectedCrop]);

  // Filter historical time-series by user's selected time scale
  const filteredTimeSeries: MarketTrendPoint[] = useMemo(() => {
    const all = data?.timeSeries ?? [];
    if (all.length === 0 || rangePreset === "ALL") return all;

    const latestMs = parseDateMs(all[all.length - 1].date) || Date.now();

    if (rangePreset === "CUSTOM") {
      const fromMs = customFrom ? new Date(`${customFrom}T00:00:00`).getTime() : 0;
      const toMs = customTo ? new Date(`${customTo}T23:59:59`).getTime() : Infinity;
      const inRange = all.filter((pt) => {
        const ms = parseDateMs(pt.date);
        return ms >= fromMs && ms <= toMs;
      });
      return inRange.length > 0 ? inRange : all;
    }

    const daysMap: Record<"7D" | "14D" | "30D" | "90D", number> = {
      "7D": 7,
      "14D": 14,
      "30D": 30,
      "90D": 90,
    };
    const cutoffMs = latestMs - daysMap[rangePreset] * 24 * 60 * 60 * 1000;
    const sliced = all.filter((pt) => parseDateMs(pt.date) >= cutoffMs);
    return sliced.length > 0 ? sliced : all;
  }, [data?.timeSeries, rangePreset, customFrom, customTo]);

  const handleGenerateForecast = async (targetHorizon = horizonDays) => {
    if (!data?.stats) return;
    setForecastLoading(true);
    setForecastError(null);
    try {
      const res = await getMarketForecast({
        state: place.state,
        commodity: selectedCrop,
        horizonDays: targetHorizon,
        history: filteredTimeSeries,
        stats: data.stats,
      });
      setForecast(res);
    } catch (err) {
      setForecast(null);
      setForecastError(
        err instanceof Error
          ? err.message
          : "Could not generate AI price forecast."
      );
    } finally {
      setForecastLoading(false);
    }
  };

  const autocompleteOptions = useMemo(() => {
    const map = new Map<
      string,
      { value: string; label: string; subtitle?: string; badge?: string }
    >();

    data?.availableCommodities.forEach((c) => {
      map.set(c.name.toLowerCase(), {
        value: c.name,
        label: c.name,
        subtitle: `${c.count} live record${c.count === 1 ? "" : "s"} in ${place.state}`,
        badge: "Live API",
      });
    });

    CROP_DATABASE.forEach((c) => {
      const key = c.name.toLowerCase();
      if (!map.has(key)) {
        map.set(key, {
          value: c.name,
          label: c.name,
          subtitle: `${c.displayName} · ${c.aliases.join(", ")}`,
          badge: c.category,
        });
      }
    });

    return Array.from(map.values());
  }, [data?.availableCommodities, place.state]);

  const topLiveChips = useMemo(() => {
    if (data?.availableCommodities && data.availableCommodities.length > 0) {
      return data.availableCommodities.slice(0, 12).map((c) => c.name);
    }
    return ["Paddy", "Wheat", "Potato", "Onion", "Tomato", "Cotton", "Mustard", "Maize"];
  }, [data?.availableCommodities]);

  const totalMarkets = data?.markets.length ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalMarkets / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = (safePage - 1) * PAGE_SIZE;
  const paginatedMarkets = (data?.markets ?? []).slice(
    startIdx,
    startIdx + PAGE_SIZE
  );

  const pageNumbers = useMemo(() => {
    const pages: Array<number | "ellipsis"> = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (safePage > 3) pages.push("ellipsis");
      const start = Math.max(2, safePage - 1);
      const end = Math.min(totalPages - 1, safePage + 1);
      for (let i = start; i <= end; i++) pages.push(i);
      if (safePage < totalPages - 2) pages.push("ellipsis");
      pages.push(totalPages);
    }
    return pages;
  }, [totalPages, safePage]);

  // Combined Historical (solid green) + Future Gemini Forecast (dashed amber) SVG chart
  const renderCombinedTimelineChart = () => {
    type UnifiedPoint = {
      kind: "actual" | "forecast";
      date: string;
      modal: number;
      low: number;
      high: number;
      recordCount?: number;
    };

    const actualPts: UnifiedPoint[] = filteredTimeSeries.map((pt) => ({
      kind: "actual",
      date: pt.date,
      modal: pt.modalPrice,
      low: pt.minPrice,
      high: pt.maxPrice,
      recordCount: pt.recordCount,
    }));

    const forecastPts: UnifiedPoint[] = (forecast?.forecast ?? []).map((pt) => ({
      kind: "forecast",
      date: pt.date,
      modal: pt.predictedModal,
      low: pt.low,
      high: pt.high,
    }));

    const combined = [...actualPts, ...forecastPts];
    if (combined.length < 2) return null;

    const allPrices = combined.flatMap((p) => [p.low, p.modal, p.high]);
    const minVal = Math.min(...allPrices) * 0.94;
    const maxVal = Math.max(...allPrices) * 1.06;

    const width = 760;
    const height = 272;
    const padX = 58;
    const padTop = 38;
    const padBottom = 46;
    const innerW = width - padX * 2;
    const innerH = height - padTop - padBottom;
    const axisY = padTop + innerH;

    const getX = (i: number) => padX + (i / (combined.length - 1)) * innerW;
    const getY = (val: number) =>
      padTop + innerH - ((val - minVal) / (maxVal - minVal || 1)) * innerH;

    // Show at most 6 evenly spaced labels with full year (no crowding)
    const maxTicks = 6;
    const step = Math.max(1, Math.ceil((combined.length - 1) / (maxTicks - 1)));
    const tickSet = new Set<number>();
    for (let i = 0; i < combined.length; i += step) tickSet.add(i);
    const lastIdx = combined.length - 1;
    if (lastIdx > 0 && tickSet.has(lastIdx - 1) && combined.length > maxTicks) {
      tickSet.delete(lastIdx - 1);
    }
    tickSet.add(lastIdx);

    const lastActualIdx = actualPts.length - 1;

    const actualLine = actualPts
      .map((pt, i) => `${i === 0 ? "M" : "L"} ${getX(i)} ${getY(pt.modal)}`)
      .join(" ");

    const actualBand =
      actualPts.length >= 2
        ? [
            ...actualPts.map((pt, i) => `${i === 0 ? "M" : "L"} ${getX(i)} ${getY(pt.high)}`),
            ...[...actualPts]
              .reverse()
              .map((pt, revIdx) => {
                const i = actualPts.length - 1 - revIdx;
                return `L ${getX(i)} ${getY(pt.low)}`;
              }),
            "Z",
          ].join(" ")
        : "";

    const forecastJoined =
      forecastPts.length > 0 && actualPts.length > 0
        ? [actualPts[lastActualIdx], ...forecastPts]
        : forecastPts;

    const forecastLine = forecastJoined
      .map((pt, j) => {
        const idx = actualPts.length > 0 ? lastActualIdx + j : j;
        return `${j === 0 ? "M" : "L"} ${getX(idx)} ${getY(pt.modal)}`;
      })
      .join(" ");

    const forecastBand =
      forecastJoined.length >= 2
        ? [
            ...forecastJoined.map((pt, j) => {
              const idx = actualPts.length > 0 ? lastActualIdx + j : j;
              return `${j === 0 ? "M" : "L"} ${getX(idx)} ${getY(pt.high)}`;
            }),
            ...[...forecastJoined]
              .reverse()
              .map((pt, revIdx) => {
                const j = forecastJoined.length - 1 - revIdx;
                const idx = actualPts.length > 0 ? lastActualIdx + j : j;
                return `L ${getX(idx)} ${getY(pt.low)}`;
              }),
            "Z",
          ].join(" ")
        : "";

    return (
      <div className="w-full overflow-x-auto">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full min-w-[560px]">
          {[0, 0.25, 0.5, 0.75, 1].map((t) => {
            const y = padTop + t * innerH;
            const val = Math.round(maxVal - t * (maxVal - minVal));
            return (
              <g key={t}>
                <line
                  x1={padX}
                  x2={width - padX}
                  y1={y}
                  y2={y}
                  stroke="#dfe8e1"
                  strokeDasharray={t === 1 ? undefined : "3 3"}
                />
                <text x={padX - 8} y={y + 4} textAnchor="end" fontSize="10" fill="#4f6056">
                  ₹{val}
                </text>
              </g>
            );
          })}

          <line x1={padX} x2={width - padX} y1={axisY} y2={axisY} stroke="#b9cbbd" strokeWidth="1" />

          {/* Forecast region subtle tint + divider */}
          {forecastPts.length > 0 && lastActualIdx >= 0 && (
            <g>
              <rect
                x={getX(lastActualIdx)}
                y={padTop}
                width={width - padX - getX(lastActualIdx)}
                height={innerH}
                fill="#d48b1c"
                opacity="0.06"
              />
              <line
                x1={getX(lastActualIdx)}
                x2={getX(lastActualIdx)}
                y1={padTop}
                y2={axisY}
                stroke="#d48b1c"
                strokeWidth="1.2"
                strokeDasharray="4 4"
              />
              <text
                x={getX(lastActualIdx) + 6}
                y={padTop + 12}
                fontSize="9.5"
                fontWeight="700"
                fill="#9c610e"
              >
                Forecast →
              </text>
            </g>
          )}

          {/* Actual shaded band & line */}
          {actualBand && <path d={actualBand} fill="#1b4d2e" opacity="0.1" />}
          {actualPts.length >= 2 && (
            <path d={actualLine} fill="none" stroke="#1b4d2e" strokeWidth="2.8" strokeLinejoin="round" />
          )}

          {/* Forecast shaded band & dashed amber line */}
          {forecastBand && <path d={forecastBand} fill="#d48b1c" opacity="0.14" />}
          {forecastPts.length > 0 && (
            <path
              d={forecastLine}
              fill="none"
              stroke="#d48b1c"
              strokeWidth="2.6"
              strokeDasharray="6 4"
              strokeLinejoin="round"
            />
          )}

          {combined.map((pt, i) => {
            const cx = getX(i);
            const cy = getY(pt.modal);
            const isHover = hoverIdx === i;
            const showTick = tickSet.has(i);
            const tipW = 160;
            const tipX = Math.min(Math.max(cx - tipW / 2, padX - 10), width - padX - tipW + 10);
            const tipY = Math.max(4, cy - 44);
            const textAnchor = i === 0 ? "start" : i === lastIdx ? "end" : "middle";
            const dotColor = pt.kind === "forecast" ? "#d48b1c" : "#1b4d2e";

            return (
              <g
                key={`${pt.kind}-${pt.date}-${i}`}
                onMouseEnter={() => setHoverIdx(i)}
                onMouseLeave={() => setHoverIdx(null)}
                className="cursor-pointer"
              >
                {showTick && (
                  <>
                    <line x1={cx} x2={cx} y1={axisY} y2={axisY + 5} stroke="#7f9a85" strokeWidth="1" />
                    <text
                      x={cx}
                      y={axisY + 20}
                      textAnchor={textAnchor}
                      fontSize="10"
                      fontWeight={isHover ? "700" : "500"}
                      fill={pt.kind === "forecast" ? "#9c610e" : "#4f6056"}
                    >
                      {formatShortDate(pt.date)}
                    </text>
                  </>
                )}

                <circle
                  cx={cx}
                  cy={cy}
                  r={isHover ? 6 : combined.length > 28 ? 2.5 : 4}
                  fill={isHover ? "#133821" : dotColor}
                  stroke="#fff"
                  strokeWidth={combined.length > 28 ? "1.2" : "2"}
                />

                {isHover && (
                  <g>
                    <rect x={tipX} y={tipY} width={tipW} height="36" rx="6" fill="#133821" />
                    <text
                      x={tipX + tipW / 2}
                      y={tipY + 14}
                      textAnchor="middle"
                      fontSize="9.8"
                      fontWeight="700"
                      fill="#ffffff"
                    >
                      {pt.kind === "forecast" ? "Forecast · " : ""}
                      {formatShortDate(pt.date)}
                    </text>
                    <text
                      x={tipX + tipW / 2}
                      y={tipY + 28}
                      textAnchor="middle"
                      fontSize="9.2"
                      fill="#d8efe0"
                    >
                      ₹{pt.modal} (₹{pt.low}–₹{pt.high})
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </svg>

        <div className="mt-2 flex flex-wrap items-center gap-4 text-[11px] font-semibold text-muted">
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-0.5 w-5 bg-brand" /> {t("legendActual")}
          </span>
          {forecastPts.length > 0 && (
            <span className="flex items-center gap-1.5 text-[#9c610e]">
              <span className="inline-block h-0.5 w-5 border-t-2 border-dashed border-[#d48b1c]" />
              {t("legendForecast", { days: forecast?.horizonDays })}
            </span>
          )}
        </div>
      </div>
    );
  };

  const renderMandiComparisonChart = () => {
    if (!data || data.markets.length === 0) return null;
    const chartMandis = paginatedMarkets;
    const allPrices = chartMandis.flatMap((m) => [
      m.minPrice ?? m.modalPrice,
      m.modalPrice,
      m.maxPrice ?? m.modalPrice,
    ]);
    const minVal = Math.min(...allPrices) * 0.92;
    const maxVal = Math.max(...allPrices) * 1.08;

    const width = 760;
    const height = 260;
    const padX = 58;
    const padTop = 24;
    const padBottom = 64;
    const innerW = width - padX * 2;
    const innerH = height - padTop - padBottom;
    const slotW = innerW / chartMandis.length;
    const barW = Math.min(36, slotW * 0.56);

    const getY = (val: number) =>
      padTop + innerH - ((val - minVal) / (maxVal - minVal || 1)) * innerH;

    return (
      <div className="w-full overflow-x-auto">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full min-w-[540px]">
          {[0, 0.25, 0.5, 0.75, 1].map((t) => {
            const y = padTop + t * innerH;
            const val = Math.round(maxVal - t * (maxVal - minVal));
            return (
              <g key={t}>
                <line
                  x1={padX}
                  x2={width - padX}
                  y1={y}
                  y2={y}
                  stroke="#dfe8e1"
                  strokeDasharray="3 3"
                />
                <text x={padX - 8} y={y + 4} textAnchor="end" fontSize="10" fill="#4f6056">
                  ₹{val}
                </text>
              </g>
            );
          })}

          {chartMandis.map((m, i) => {
            const cx = padX + slotW * i + slotW / 2;
            const barY = getY(m.modalPrice);
            const barH = Math.max(4, padTop + innerH - barY);
            const hiY = getY(m.maxPrice ?? m.modalPrice);
            const loY = getY(m.minPrice ?? m.modalPrice);
            const isHover = hoverIdx === i;
            const shortName =
              m.market.length > 13 ? `${m.market.slice(0, 12)}…` : m.market;

            return (
              <g
                key={`${m.market}-${m.variety}-${i}`}
                onMouseEnter={() => setHoverIdx(i)}
                onMouseLeave={() => setHoverIdx(null)}
                className="cursor-pointer"
              >
                <rect
                  x={cx - barW / 2}
                  y={barY}
                  width={barW}
                  height={barH}
                  rx="6"
                  fill={isHover ? "#d48b1c" : i === 0 && safePage === 1 ? "#1b4d2e" : "#3a7d52"}
                />
                <line x1={cx} x2={cx} y1={hiY} y2={loY} stroke="#133821" strokeWidth="1.5" />
                <circle cx={cx} cy={hiY} r="2.5" fill="#133821" />
                <circle cx={cx} cy={loY} r="2.5" fill="#133821" />

                <text
                  x={cx}
                  y={height - 40}
                  textAnchor="end"
                  fontSize="10"
                  fill="#4f6056"
                  transform={`rotate(-28, ${cx}, ${height - 40})`}
                >
                  {shortName}
                </text>

                {isHover && (
                  <g>
                    <rect x={cx - 64} y={Math.max(4, barY - 38)} width="128" height="32" rx="6" fill="#133821" />
                    <text x={cx} y={Math.max(16, barY - 24)} textAnchor="middle" fontSize="10" fontWeight="700" fill="#ffffff">
                      ₹{m.modalPrice.toLocaleString("en-IN")}/qt
                    </text>
                    <text x={cx} y={Math.max(28, barY - 12)} textAnchor="middle" fontSize="9" fill="#d8efe0">
                      {formatShortDate(m.updatedAt)}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    );
  };

  const hasForecast = (forecast?.forecast?.length ?? 0) > 0;
  const showCombinedLine = filteredTimeSeries.length >= 2 || hasForecast;

  return (
    <main className="mx-auto flex max-w-[1440px] flex-col gap-5 px-4 pt-5 xl:px-6">
      {/* The most successful crop of today? */}
      <section className="rounded-2xl border border-brand/15 bg-gradient-to-br from-[#f2f8f3] via-white to-[#fdf9ef] p-6 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <p className="font-sans text-[11px] font-bold tracking-[1.2px] text-brand uppercase">
              {t("bestEyebrow", { state: place.state })}
            </p>
            <h2 className="font-bree text-2xl text-[#182820] sm:text-3xl">
              {t("bestTitle")}
            </h2>
            <p className="mt-1 text-xs text-muted">
              {t("bestSubtitle", { state: place.state })}{" "}
              <span className="font-semibold text-brand-dark">
                {t("bestFormula")}
              </span>
              .
            </p>
          </div>

          <button
            type="button"
            onClick={() => void handleFindBestCrop()}
            disabled={bestCropLoading}
            className="cursor-pointer rounded-full bg-brand px-5 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-60"
          >
            {bestCropLoading
              ? t("analyzingCrops")
              : bestCrop
                ? t("recalculateWinner")
                : t("findWinner")}
          </button>
        </div>

        {bestCropError && (
          <div className="mt-4 rounded-xl border border-red-200 bg-[#FBEBEB] px-4 py-3 text-xs text-[#7C1C21]">
            <strong>{t("aiFailed")}</strong> {bestCropError}
          </div>
        )}

        {bestCropLoading && (
          <div className="mt-5 flex items-center gap-3 rounded-xl border border-brand/10 bg-white/80 p-4 text-sm font-semibold text-brand">
            <div className="size-5 animate-spin rounded-full border-2 border-mint border-t-brand" />
            {t("comparingLive", { state: place.state })}
          </div>
        )}

        {bestCrop && !bestCropLoading && (
          <div className="mt-5 flex flex-col gap-4">
            {/* #1 Winner Spotlight */}
            <div className="rounded-2xl border border-brand/20 bg-brand p-5 text-white shadow-xs">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-[#e8f3eb] px-2.5 py-0.5 text-[10px] font-bold text-brand uppercase">
                      {t("winnerBadge")}
                    </span>
                    <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-semibold">
                      {bestCrop.winner.season} · {bestCrop.date}
                    </span>
                    <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-semibold">
                      {bestCrop.winner.dataSource === "live"
                        ? t("livePriceBadge")
                        : t("estPriceBadge")}
                    </span>
                    <span className="rounded-full bg-[#f4c97d]/25 px-2.5 py-0.5 text-[10px] font-semibold text-[#ffe8bd] capitalize">
                      {t("confidence", { level: bestCrop.winner.confidence })}
                    </span>
                  </div>
                  <h3 className="mt-2 font-bree text-3xl text-white">
                    {bestCrop.winner.crop}
                  </h3>
                  <p className="mt-1 max-w-2xl text-xs text-[#d8efe0]">
                    {bestCrop.explanation}
                  </p>
                </div>

                <div className="rounded-xl bg-white/10 px-4 py-3 text-right">
                  <p className="text-[10px] font-bold tracking-wide text-[#d8efe0] uppercase">
                    {t("netProfitLabel")}
                  </p>
                  <p className="font-bree text-3xl text-white">
                    ₹{bestCrop.winner.projectedProfitPerHectare.toLocaleString("en-IN")}
                  </p>
                  <p className="text-[11px] font-semibold text-[#ffe8bd]">
                    {t("roiLine", {
                      roi: bestCrop.winner.roiPct,
                      days: bestCrop.winner.durationDays,
                      perDay: bestCrop.winner.profitPerDayPerHectare.toLocaleString("en-IN"),
                    })}
                  </p>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <div className="rounded-xl bg-white/10 px-3 py-2">
                  <p className="text-[10px] text-[#d8efe0]">{t("projHarvestPrice")}</p>
                  <p className="text-sm font-bold">
                    ₹{bestCrop.winner.projectedHarvestPricePerQuintal.toLocaleString("en-IN")}/qt
                  </p>
                </div>
                <div className="rounded-xl bg-white/10 px-3 py-2">
                  <p className="text-[10px] text-[#d8efe0]">{t("estYield")}</p>
                  <p className="text-sm font-bold">
                    {bestCrop.winner.estimatedYieldQuintalsPerHectare} qt/ha
                  </p>
                </div>
                <div className="rounded-xl bg-white/10 px-3 py-2">
                  <p className="text-[10px] text-[#d8efe0]">{t("projRevenue")}</p>
                  <p className="text-sm font-bold">
                    ₹{bestCrop.winner.projectedRevenuePerHectare.toLocaleString("en-IN")}/ha
                  </p>
                </div>
                <div className="rounded-xl bg-white/10 px-3 py-2">
                  <p className="text-[10px] text-[#d8efe0]">{t("totalCultCost")}</p>
                  <p className="text-sm font-bold">
                    ₹{bestCrop.winner.estimatedCultivationCostPerHectare.toLocaleString("en-IN")}/ha
                  </p>
                </div>
              </div>

              {/* Itemized Cultivation Cost Breakdown */}
              <div className="mt-3 rounded-xl bg-white/10 p-3">
                <p className="mb-2 text-[10px] font-bold tracking-wide text-[#d8efe0] uppercase">
                  {t("breakdownHeading", { days: bestCrop.winner.durationDays })}
                </p>
                <div className="grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-3 lg:grid-cols-6">
                  <div className="rounded-lg bg-white/10 px-2.5 py-1.5">
                    <p className="text-[10px] text-[#d8efe0]">{t("costSeeds")}</p>
                    <p className="font-bold">
                      ₹{bestCrop.winner.costBreakdown.seedsAndPlanting.toLocaleString("en-IN")}
                    </p>
                  </div>
                  <div className="rounded-lg bg-white/10 px-2.5 py-1.5">
                    <p className="text-[10px] text-[#d8efe0]">{t("costFert")}</p>
                    <p className="font-bold">
                      ₹{bestCrop.winner.costBreakdown.fertilizersAndNutrients.toLocaleString("en-IN")}
                    </p>
                  </div>
                  <div className="rounded-lg bg-white/10 px-2.5 py-1.5">
                    <p className="text-[10px] text-[#d8efe0]">{t("costIrrig")}</p>
                    <p className="font-bold">
                      ₹{bestCrop.winner.costBreakdown.irrigationAndPower.toLocaleString("en-IN")}
                    </p>
                  </div>
                  <div className="rounded-lg bg-white/10 px-2.5 py-1.5">
                    <p className="text-[10px] text-[#d8efe0]">{t("costPest")}</p>
                    <p className="font-bold">
                      ₹{bestCrop.winner.costBreakdown.pesticidesAndWeeding.toLocaleString("en-IN")}
                    </p>
                  </div>
                  <div className="rounded-lg bg-white/10 px-2.5 py-1.5">
                    <p className="text-[10px] text-[#d8efe0]">{t("costLabor")}</p>
                    <p className="font-bold">
                      ₹{bestCrop.winner.costBreakdown.laborAndHarvesting.toLocaleString("en-IN")}
                    </p>
                  </div>
                  <div className="rounded-lg bg-white/10 px-2.5 py-1.5">
                    <p className="text-[10px] text-[#d8efe0]">{t("costHolding")}</p>
                    <p className="font-bold">
                      ₹{bestCrop.winner.costBreakdown.durationAndHolding.toLocaleString("en-IN")}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Top 5 Contenders Table */}
            <div className="overflow-x-auto rounded-2xl border border-brand/10 bg-white">
              <table className="w-full min-w-[740px] text-left text-xs">
                <thead className="bg-mint-light/70 text-[10px] font-bold tracking-wide text-muted uppercase">
                  <tr>
                    <th className="px-4 py-2.5">{t("colRank")}</th>
                    <th className="px-4 py-2.5">{t("colCropCycle")}</th>
                    <th className="px-4 py-2.5 text-right">{t("colProjPrice")}</th>
                    <th className="px-4 py-2.5 text-right">{t("colYield")}</th>
                    <th className="px-4 py-2.5 text-right">{t("colCult")}</th>
                    <th className="px-4 py-2.5 text-right">{t("colProfitHa")}</th>
                    <th className="px-4 py-2.5 text-right">{t("colAction")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand/10">
                  {bestCrop.rankings.map((entry, idx) => (
                    <tr
                      key={entry.crop}
                      className={idx === 0 ? "bg-[#f2f8f3]/60" : "hover:bg-[#fafbf8]"}
                    >
                      <td className="px-4 py-2.5 font-bold text-brand">#{idx + 1}</td>
                      <td className="px-4 py-2.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-[#182820]">
                            {entry.crop}
                          </span>
                          <span className="rounded-full bg-mint-light px-2 py-0.5 text-[9px] font-semibold text-brand-dark">
                            ~{entry.durationDays}d
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${
                              entry.dataSource === "live"
                                ? "bg-[#e3f3e8] text-brand"
                                : "bg-[#fdf3de] text-[#9c610e]"
                            }`}
                          >
                            {entry.dataSource === "live" ? t("liveShort") : t("estShort")}
                          </span>
                        </div>
                        {entry.reasoning && (
                          <p className="mt-0.5 max-w-xs text-[11px] text-muted">
                            {entry.reasoning}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right font-semibold text-[#182820]">
                        ₹{entry.projectedHarvestPricePerQuintal.toLocaleString("en-IN")}
                      </td>
                      <td className="px-4 py-2.5 text-right text-muted">
                        {entry.estimatedYieldQuintalsPerHectare}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <p className="font-semibold text-[#182820]">
                          ₹{entry.estimatedCultivationCostPerHectare.toLocaleString("en-IN")}
                        </p>
                        <p className="text-[10px] text-muted">
                          {t("costFert").split(" ")[0]} ₹{Math.round(entry.costBreakdown.fertilizersAndNutrients / 1000)}k · {t("costIrrig").split(" ")[0]} ₹{Math.round(entry.costBreakdown.irrigationAndPower / 1000)}k · {t("costHolding").split(" ")[0]} ₹{Math.round(entry.costBreakdown.durationAndHolding / 1000)}k
                        </p>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <span
                          className={`font-bold ${
                            entry.projectedProfitPerHectare >= 0
                              ? "text-brand"
                              : "text-[#7C1C21]"
                          }`}
                        >
                          ₹{entry.projectedProfitPerHectare.toLocaleString("en-IN")}
                        </span>
                        <p className="text-[10px] text-muted">
                          {entry.roiPct}% ROI · ₹{entry.profitPerDayPerHectare.toLocaleString("en-IN")}/d
                        </p>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedCrop(entry.crop);
                            setQuery(entry.crop);
                          }}
                          className="cursor-pointer rounded-full border border-brand/20 bg-white px-2.5 py-1 text-[10px] font-bold text-brand transition hover:bg-mint-light"
                        >
                          {t("viewChart")}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {bestCrop.assumptions.length > 0 && (
              <div className="rounded-xl border border-brand/10 bg-white/80 px-4 py-2.5 text-[11px] text-muted">
                <strong className="text-brand-dark">{t("assumptions")}</strong>{" "}
                {bestCrop.assumptions.join(" · ")}
              </div>
            )}
          </div>
        )}

        {/* Always-visible Custom Side-by-Side Profitability Comparison */}
        <div className="mt-5 rounded-2xl border border-brand/15 bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold tracking-[1.2px] text-brand uppercase">
                {t("compareTitle")}
              </p>
              <p className="mt-0.5 text-xs text-muted">
                {t("compareDesc", { state: place.state })}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {compareCrops.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setCompareCrops([]);
                    setCompareResults([]);
                    setCompareError(null);
                  }}
                  className="cursor-pointer rounded-xl border border-brand/20 bg-white px-3 py-1.5 text-[11px] font-semibold text-muted transition hover:bg-mint-light hover:text-brand-dark"
                >
                  {t("compareClear")}
                </button>
              )}
              <button
                type="button"
                disabled={compareCrops.length < 2 || compareLoading}
                onClick={() => void handleRunCustomCompare()}
                className="cursor-pointer rounded-xl bg-brand px-4 py-2 text-xs font-bold text-white transition hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-50"
              >
                {compareLoading
                  ? t("compareLoadingBtn")
                  : t("compareBtn", {
                      count: compareCrops.length >= 2 ? String(compareCrops.length) : "2–3",
                    })}
              </button>
            </div>
          </div>

          {/* Search & Add crop row */}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <AutocompleteInput
              value={compareQuery}
              onChange={setCompareQuery}
              onSelect={(opt) => addCompareCrop(opt.value)}
              options={autocompleteOptions}
              allowCustom={true}
              placeholder={t("comparePlaceholder")}
              className="min-w-[220px] flex-1"
              inputClassName="w-full rounded-xl border border-brand/20 bg-[#fafbf8] px-3.5 py-2 text-xs font-medium text-[#182820] outline-none focus:border-brand focus:bg-white"
            />
            <button
              type="button"
              onClick={() => addCompareCrop(compareQuery)}
              disabled={!compareQuery.trim() || compareCrops.length >= 3}
              className="shrink-0 cursor-pointer rounded-xl border border-brand/25 bg-mint-light px-4 py-2 text-xs font-bold text-brand transition hover:bg-mint disabled:cursor-not-allowed disabled:opacity-50"
            >
              {t("compareAddBtn")}
            </button>
          </div>

          {/* Selected crops pills */}
          {compareCrops.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-semibold text-muted">
                {t("compareSelected", { count: compareCrops.length })}
              </span>
              {compareCrops.map((crop) => (
                <span
                  key={crop}
                  className="inline-flex items-center gap-1.5 rounded-full border border-brand bg-brand px-3 py-1 text-[11px] font-semibold text-white"
                >
                  {crop}
                  <button
                    type="button"
                    aria-label={`Remove ${crop}`}
                    onClick={() => removeCompareCrop(crop)}
                    className="cursor-pointer rounded-full px-1 text-white/80 hover:bg-white/20 hover:text-white"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}

          {/* Quick-pick suggestions */}
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-bold tracking-wide text-muted uppercase">
              {bestCrop?.rankings.length
                ? t("compareQuickContenders")
                : t("compareQuickAdd")}
            </span>
            {(() => {
              const suggestions = Array.from(
                new Set(
                  bestCrop?.rankings.length
                    ? bestCrop.rankings.map((r) => r.crop)
                    : [selectedCrop, ...topLiveChips.slice(0, 7)]
                )
              );
              return suggestions.map((crop) => {
                const active = compareCrops.some(
                  (c) => c.toLowerCase() === crop.toLowerCase()
                );
                return (
                  <button
                    key={crop}
                    type="button"
                    disabled={active || compareCrops.length >= 3}
                    onClick={() => addCompareCrop(crop)}
                    className={`cursor-pointer rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition ${
                      active
                        ? "border-brand/30 bg-mint text-brand opacity-70"
                        : "border-brand/15 bg-[#fafbf8] text-[#182820] hover:bg-mint-light disabled:cursor-not-allowed disabled:opacity-40"
                    }`}
                  >
                    {active ? `✓ ${crop}` : `+ ${crop}`}
                  </button>
                );
              });
            })()}
          </div>

          {compareError && (
            <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-medium text-amber-900">
              {compareError}
            </div>
          )}

          {compareLoading && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-brand/10 bg-[#fafbf8] px-4 py-3 text-xs text-muted">
              <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-brand/30 border-t-brand" />
              {t("compareLoadingMsg", { crops: compareCrops.join(", ") })}
            </div>
          )}

          {/* Side-by-Side Result Cards */}
          {!compareLoading && compareResults.length > 0 && (() => {
            const maxRevenue = Math.max(
              1,
              ...compareResults.map((e) => e.projectedRevenuePerHectare)
            );
            const bestProfitVal = Math.max(
              ...compareResults.map((e) => e.projectedProfitPerHectare)
            );
            return (
              <>
                <div
                  className={`mt-4 grid grid-cols-1 gap-3 ${
                    compareResults.length === 2
                      ? "md:grid-cols-2"
                      : "md:grid-cols-2 lg:grid-cols-3"
                  }`}
                >
                  {compareResults.map((entry) => {
                    const revenue = entry.projectedRevenuePerHectare;
                    const revPct = Math.round((revenue / maxRevenue) * 100);
                    const costPct = Math.min(
                      100,
                      Math.round(
                        (entry.estimatedCultivationCostPerHectare / maxRevenue) *
                          100
                      )
                    );
                    const isLeader =
                      compareResults.length >= 2 &&
                      entry.projectedProfitPerHectare === bestProfitVal;
                    return (
                      <div
                        key={entry.crop}
                        className={`rounded-xl border p-3.5 transition ${
                          isLeader
                            ? "border-brand bg-mint-light/50 ring-1 ring-brand/20"
                            : "border-brand/10 bg-[#fafbf8]"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-bree text-base text-[#182820]">
                                {entry.crop}
                              </span>
                              {isLeader && (
                                <span className="rounded-full bg-brand px-2 py-0.5 text-[9px] font-bold tracking-wide text-white uppercase">
                                  {t("compareBestProfit")}
                                </span>
                              )}
                            </div>
                            <p className="text-[10px] text-muted">
                              {entry.hasLivePrice
                                ? t("compareLivePrice")
                                : t("compareAiBaseline")}
                            </p>
                          </div>
                          <div className="flex items-center gap-1">
                            <span className="rounded-full bg-mint px-2 py-0.5 text-[10px] font-bold text-brand">
                              {entry.roiPct}% ROI
                            </span>
                            <button
                              type="button"
                              aria-label={`Remove ${entry.crop}`}
                              onClick={() => removeCompareCrop(entry.crop)}
                              className="cursor-pointer rounded-full px-1.5 py-0.5 text-xs text-muted hover:bg-brand/10 hover:text-[#182820]"
                            >
                              ×
                            </button>
                          </div>
                        </div>

                        <div className="mt-3 space-y-2 text-[11px]">
                          <div>
                            <div className="flex justify-between text-muted">
                              <span>{t("compareRevenueHa")}</span>
                              <span className="font-semibold text-[#182820]">
                                ₹{revenue.toLocaleString("en-IN")}
                              </span>
                            </div>
                            <div className="mt-0.5 h-2 w-full overflow-hidden rounded-full bg-brand/10">
                              <div
                                className="h-full rounded-full bg-brand"
                                style={{ width: `${revPct}%` }}
                              />
                            </div>
                          </div>
                          <div>
                            <div className="flex justify-between text-muted">
                              <span>{t("compareCostHa")}</span>
                              <span className="font-semibold text-[#182820]">
                                ₹{entry.estimatedCultivationCostPerHectare.toLocaleString("en-IN")}
                              </span>
                            </div>
                            <div className="mt-0.5 h-2 w-full overflow-hidden rounded-full bg-amber-100">
                              <div
                                className="h-full rounded-full bg-[#d48b1c]"
                                style={{ width: `${costPct}%` }}
                              />
                            </div>
                          </div>
                        </div>

                        <div className="mt-3 flex items-center justify-between border-t border-brand/10 pt-2 text-xs">
                          <span className="text-muted">{t("compareNetProfitHa")}</span>
                          <span
                            className={`font-bree text-sm ${
                              entry.projectedProfitPerHectare >= 0
                                ? "text-brand"
                                : "text-red-700"
                            }`}
                          >
                            ₹{entry.projectedProfitPerHectare.toLocaleString("en-IN")}
                          </span>
                        </div>

                        <div className="mt-1.5 flex flex-wrap gap-x-2 gap-y-0.5 text-[10px] text-muted">
                          <span>~{entry.durationDays} {t("compareDays")}</span>
                          <span>· ₹{entry.profitPerDayPerHectare.toLocaleString("en-IN")}{t("comparePerHaDay")}</span>
                          <span>· {entry.estimatedYieldQuintalsPerHectare} qt/ha</span>
                        </div>
                        {typeof entry.breakEvenPricePerQt === "number" && entry.breakEvenPricePerQt > 0 && (
                          <p className="mt-0.5 text-[10px] text-muted">
                            {t("compareBreakEven")} ₹{entry.breakEvenPricePerQt.toLocaleString("en-IN")}/qt
                          </p>
                        )}
                        {(entry.idealSowingWindow || entry.idealHarvestWindow) && (
                          <p className="mt-1 text-[10px] text-brand-dark/80">
                            {entry.idealSowingWindow ? `${t("compareSow")} ${entry.idealSowingWindow}` : ""}
                            {entry.idealSowingWindow && entry.idealHarvestWindow ? " → " : ""}
                            {entry.idealHarvestWindow ? `${t("compareHarvest")} ${entry.idealHarvestWindow}` : ""}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
                <p className="mt-3 text-[10px] text-muted italic">
                  {t("compareDisclaimer")}
                </p>
              </>
            );
          })()}
        </div>
      </section>

      <div className="rounded-2xl border border-brand/10 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-sans text-[11px] font-bold tracking-[1.2px] text-muted uppercase">
                {t("liveRatesEyebrow", { state: place.state })}
              </p>
              {data && !error && (
                <span className="rounded-full bg-[#e3f3e8] px-2.5 py-0.5 text-[10px] font-bold text-brand">
                  {t("liveApiBadge", { count: data.totalRecords, state: place.state })}
                </span>
              )}
            </div>
            <h1 className="font-bree text-3xl text-[#182820]">
              {t("pageTitle")}
            </h1>
          </div>

          <div className="flex w-full flex-col items-end gap-1.5 sm:w-80">
            <AutocompleteInput
              value={query}
              onChange={setQuery}
              onSelect={(opt) => {
                setSelectedCrop(opt.value);
                setQuery(opt.label);
              }}
              options={autocompleteOptions}
              allowCustom
              maxResults={12}
              placeholder={t("searchPlaceholder", { state: place.state })}
              className="w-full"
            />
            <p className="text-[11px] text-muted">
              {t("viewingLabel")} <strong className="text-brand">{selectedCrop}</strong>{" "}
              {t("inLabel")} <strong>{place.state}</strong>
            </p>
          </div>
        </div>

        {/* Live State Commodity Pills */}
        <div className="mt-4 flex flex-wrap gap-2">
          {topLiveChips.map((name) => {
            const active = selectedCrop.toLowerCase() === name.toLowerCase();
            return (
              <button
                key={name}
                type="button"
                onClick={() => {
                  setSelectedCrop(name);
                  setQuery(name);
                }}
                className={`cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition ${
                  active
                    ? "bg-brand text-white"
                    : "border border-brand/15 bg-mint-light/70 text-brand-dark hover:bg-mint"
                }`}
              >
                {name}
              </button>
            );
          })}
        </div>

        {loading ? (
          <div className="mt-6 flex h-64 flex-col items-center justify-center rounded-2xl border border-brand/10 bg-[#fafbf8]">
            <div className="mb-3 size-8 animate-spin rounded-full border-2 border-mint border-t-brand" />
            <p className="text-sm font-semibold text-brand">
              {t("loadingPrices", { state: place.state })}
            </p>
          </div>
        ) : error ? (
          <div className="mt-6 rounded-2xl border border-red-200 bg-[#FBEBEB] p-6 text-[#7C1C21]">
            <h2 className="font-bree text-lg">{t("apiUnavailable")}</h2>
            <p className="mt-1 text-sm">{error}</p>
            <p className="mt-2 text-xs opacity-90">
              Ensure <code className="rounded bg-white/70 px-1.5 py-0.5">npm run server</code> is running with{" "}
              <code className="rounded bg-white/70 px-1.5 py-0.5">MARKET_API_KEY</code> and{" "}
              <code className="rounded bg-white/70 px-1.5 py-0.5">MARKET_RESOURCE_ID</code> set in{" "}
              <code className="rounded bg-white/70 px-1.5 py-0.5">.env</code>.
            </p>
          </div>
        ) : !data || !data.stats ? (
          <div className="mt-6 rounded-2xl border border-brand/15 bg-[#fafbf8] p-6 text-center">
            <h2 className="font-bree text-xl text-[#182820]">
              {t("noLiveRecords", { crop: selectedCrop, state: place.state })}
            </h2>
            <p className="mt-1 text-xs text-muted">
              {t("noLiveHint", { state: place.state })}
            </p>
          </div>
        ) : (
          <>
            {/* Time Scale + Gemini Forecast Controls */}
            <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-brand/10 bg-[#fafbf8] p-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-muted">{t("timeScale")}</span>
                <div className="flex rounded-full border border-brand/15 bg-white p-0.5 text-xs font-semibold">
                  {(["7D", "14D", "30D", "90D", "ALL"] as const).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setRangePreset(preset)}
                      className={`cursor-pointer rounded-full px-2.5 py-1 transition ${
                        rangePreset === preset
                          ? "bg-brand text-white"
                          : "text-muted hover:text-brand"
                      }`}
                    >
                      {preset === "ALL" ? t("all") : preset}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1.5 text-xs">
                  <input
                    type="date"
                    value={customFrom}
                    onChange={(e) => {
                      setCustomFrom(e.target.value);
                      setRangePreset("CUSTOM");
                    }}
                    className="rounded-lg border border-brand/20 bg-white px-2 py-1 text-xs"
                  />
                  <span className="text-muted">{t("to")}</span>
                  <input
                    type="date"
                    value={customTo}
                    onChange={(e) => {
                      setCustomTo(e.target.value);
                      setRangePreset("CUSTOM");
                    }}
                    className="rounded-lg border border-brand/20 bg-white px-2 py-1 text-xs"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-muted">{t("forecastLabel")}</span>
                <select
                  value={horizonDays}
                  onChange={(e) => setHorizonDays(Number(e.target.value) as 7 | 14 | 30)}
                  className="rounded-lg border border-brand/20 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#182820]"
                >
                  <option value={7}>{t("next7")}</option>
                  <option value={14}>{t("next14")}</option>
                  <option value={30}>{t("next30")}</option>
                </select>
                <button
                  type="button"
                  disabled={forecastLoading}
                  onClick={() => void handleGenerateForecast(horizonDays)}
                  className="cursor-pointer rounded-xl bg-[#d48b1c] px-4 py-1.5 text-xs font-bold text-white transition hover:bg-[#be7b15] disabled:opacity-60"
                >
                  {forecastLoading ? t("predictingBtn") : t("predictBtn")}
                </button>
                <button
                  type="button"
                  disabled={profitProjLoading || loading}
                  onClick={() => void handleEstimateProfitProjection()}
                  className="cursor-pointer rounded-xl bg-brand px-4 py-1.5 text-xs font-bold text-white transition hover:bg-brand-dark disabled:opacity-60"
                >
                  {profitProjLoading ? t("estimatingProfitBtn") : t("estProfitBtn")}
                </button>
              </div>
            </div>

            {forecastError && (
              <div className="mt-3 rounded-xl border border-amber-300 bg-[#fff8eb] px-4 py-2.5 text-xs font-semibold text-[#8a570c]">
                {forecastError}
              </div>
            )}

            {profitProjError && (
              <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700">
                {profitProjError}
              </div>
            )}

            {/* Main Chart */}
            <div className="mt-4 rounded-2xl border border-brand/10 bg-[#fafbf8] p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-muted">
                    {showCombinedLine
                      ? t("chartSubtitleLine")
                      : t("chartSubtitleMandis", {
                          state: place.state,
                          page: safePage,
                          total: totalPages,
                        })}
                  </p>
                  <h2 className="font-bree text-xl text-[#182820]">
                    {t("chartTitle", { crop: selectedCrop, state: place.state })}
                  </h2>
                </div>
                <span className="rounded-lg border border-brand/20 bg-white px-3 py-1 text-xs font-semibold text-muted">
                  {t("updatedAt", {
                    time: new Date(data.fetchedAt).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    }),
                  })}
                </span>
              </div>

              {showCombinedLine
                ? renderCombinedTimelineChart()
                : renderMandiComparisonChart()}
            </div>

            {/* Gemini AI Forecast Explanation Card */}
            {forecast && (
              <div className="mt-4 rounded-2xl border border-[#e6c47e] bg-[#fffbf2] p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-[10px] font-bold tracking-[1.2px] text-[#9c610e] uppercase">
                      {t("aiOutlookEyebrow", { days: forecast.horizonDays })}
                    </p>
                    <h3 className="font-bree text-xl text-[#182820]">
                      {forecast.summary}
                    </h3>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <SpeakButton
                      text={`${forecast.summary}. ${forecast.reasons.join(" ")}`}
                    />
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-bold capitalize ${
                        forecast.trendDirection === "rising"
                          ? "bg-[#e3f3e8] text-brand"
                          : forecast.trendDirection === "falling"
                            ? "bg-[#FBEBEB] text-[#9D242A]"
                            : "bg-cream text-[#182820]"
                      }`}
                    >
                      {forecast.trendDirection === "rising"
                        ? t("trendRising")
                        : forecast.trendDirection === "falling"
                          ? t("trendFalling")
                          : t("trendStable")}
                    </span>
                    <span className="rounded-full border border-[#e6c47e] bg-white px-3 py-1 text-xs font-semibold text-[#8a570c] capitalize">
                      {t("confidence", { level: forecast.confidence })}
                    </span>
                  </div>
                </div>

                <div className="mt-3">
                  <p className="text-xs font-bold text-[#7c4d09]">
                    {t("whyPredicted")}
                  </p>
                  <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm text-[#182820]">
                    {forecast.reasons.map((reason, idx) => (
                      <li key={idx}>{reason}</li>
                    ))}
                  </ul>
                  <p className="mt-3 border-t border-[#e6c47e]/60 pt-2 text-[11px] text-[#7c4d09]/80 italic">
                    {t("aiDisclaimerNote")}
                  </p>
                </div>
              </div>
            )}

            {/* Ideal Sowing & Harvest Profit Estimate Card */}
            {profitProj && (
              <div className="mt-4 rounded-2xl border border-brand/20 bg-mint-light/55 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-bold tracking-[1.2px] text-brand uppercase">
                      {t("profitProjEyebrow", {
                        crop: profitProj.commodity,
                        state: profitProj.state,
                      })}
                    </p>
                    <h3 className="font-bree text-xl text-[#182820]">
                      {t("profitProjTitle")}
                    </h3>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <SpeakButton
                      text={`${profitProj.commodity}. Ideal sowing: ${profitProj.idealSowingWindow}. Ideal harvest: ${profitProj.idealHarvestWindow}. Projected profit per hectare: ${profitProj.projectedProfitPerHectare} rupees. ${profitProj.explanation}`}
                    />
                    <span className="rounded-full bg-white px-3 py-1 text-[11px] font-bold text-brand shadow-2xs">
                      {profitProj.usedForecastData
                        ? t("projBadgeForecast")
                        : t("projBadgeLive")}
                    </span>
                    <div className="flex items-center gap-1.5 rounded-lg border border-brand/20 bg-white px-2.5 py-1 text-xs">
                      <span className="font-semibold text-muted">
                        {t("estProfitAreaLabel")}:
                      </span>
                      <input
                        type="number"
                        min={0.5}
                        step={0.5}
                        value={profitAreaAcres}
                        onChange={(e) =>
                          setProfitAreaAcres(
                            Math.max(0.5, Number(e.target.value) || 1)
                          )
                        }
                        className="w-16 text-right font-bold text-[#182820] outline-none"
                      />
                    </div>
                  </div>
                </div>

                {/* Ideal Sowing / Harvest Dates & Cycle */}
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded-xl border border-brand/10 bg-white p-3">
                    <p className="text-[10px] font-bold tracking-wide text-muted uppercase">
                      {t("sowingWindowLabel")}
                    </p>
                    <p className="mt-0.5 font-bree text-base text-brand-dark">
                      {profitProj.idealSowingWindow}
                    </p>
                    <p className="text-[11px] text-muted">
                      {formatShortDate(profitProj.idealSowingDate)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-brand/10 bg-white p-3">
                    <p className="text-[10px] font-bold tracking-wide text-muted uppercase">
                      {t("harvestWindowLabel")}
                    </p>
                    <p className="mt-0.5 font-bree text-base text-brand-dark">
                      {profitProj.idealHarvestWindow}
                    </p>
                    <p className="text-[11px] text-muted">
                      {formatShortDate(profitProj.idealHarvestDate)} · ~{profitProj.durationDays} days
                    </p>
                  </div>
                  <div className="rounded-xl border border-brand/10 bg-white p-3">
                    <p className="text-[10px] font-bold tracking-wide text-muted uppercase">
                      {t("projHarvestPrice")}
                    </p>
                    <p className="mt-0.5 font-bree text-base text-[#182820]">
                      ₹{profitProj.projectedHarvestPricePerQt.toLocaleString("en-IN")}/qt
                    </p>
                    <p className="text-[11px] text-muted">
                      Now: ₹{profitProj.currentPricePerQt.toLocaleString("en-IN")}/qt
                    </p>
                  </div>
                </div>

                {/* Profit Summary Strip */}
                <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
                  <div className="rounded-xl border border-brand/15 bg-white p-3.5">
                    <p className="text-[10px] font-bold tracking-wide text-muted uppercase">
                      {t("estProfitTotal", { acres: profitAreaAcres })}
                    </p>
                    <p
                      className={`mt-1 font-bree text-xl ${
                        profitProj.projectedProfitPerAcre >= 0
                          ? "text-brand"
                          : "text-red-700"
                      }`}
                    >
                      ₹
                      {Math.round(
                        profitProj.projectedProfitPerAcre * profitAreaAcres
                      ).toLocaleString("en-IN")}
                    </p>
                  </div>
                  <div className="rounded-xl border border-brand/15 bg-white p-3.5">
                    <p className="text-[10px] font-bold tracking-wide text-muted uppercase">
                      {t("estProfitHa")}
                    </p>
                    <p
                      className={`mt-1 font-bree text-xl ${
                        profitProj.projectedProfitPerHectare >= 0
                          ? "text-brand"
                          : "text-red-700"
                      }`}
                    >
                      ₹{profitProj.projectedProfitPerHectare.toLocaleString("en-IN")}
                    </p>
                    <p className="text-[10px] font-semibold text-muted">
                      {profitProj.roiPercent}% ROI
                    </p>
                  </div>
                  <div className="rounded-xl border border-brand/10 bg-white p-3.5">
                    <p className="text-[10px] font-bold tracking-wide text-muted uppercase">
                      {t("estYield")}
                    </p>
                    <p className="mt-1 font-bree text-xl text-[#182820]">
                      {profitProj.expectedYieldQtPerAcre} qt/ac
                    </p>
                    <p className="text-[10px] text-muted">
                      {profitProj.expectedYieldQtPerHectare} qt/ha
                    </p>
                  </div>
                  <div className="rounded-xl border border-brand/10 bg-white p-3.5">
                    <p className="text-[10px] font-bold tracking-wide text-muted uppercase">
                      {t("breakEvenLabel")}
                    </p>
                    <p className="mt-1 font-bree text-xl text-[#182820]">
                      ₹{profitProj.breakEvenPricePerQt.toLocaleString("en-IN")}/qt
                    </p>
                    <p className="text-[10px] text-muted">
                      Cost: ₹{profitProj.totalCostPerAcre.toLocaleString("en-IN")}/ac
                    </p>
                  </div>
                </div>

                {/* 6-Part Itemized Cultivation Cost Breakdown */}
                <div className="mt-3 rounded-xl border border-brand/10 bg-white p-3.5">
                  <p className="text-[11px] font-bold tracking-wide text-brand uppercase">
                    {t("profitBreakdownTitle")}
                  </p>
                  <div className="mt-2 grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-3 lg:grid-cols-6">
                    <div className="rounded-lg bg-[#fafbf8] p-2">
                      <p className="text-muted">{t("costSeeds")}</p>
                      <p className="font-bold text-[#182820]">
                        ₹{profitProj.costBreakdownPerHectare.seedsAndPlanting.toLocaleString("en-IN")}
                      </p>
                    </div>
                    <div className="rounded-lg bg-[#fafbf8] p-2">
                      <p className="text-muted">{t("costFert")}</p>
                      <p className="font-bold text-[#182820]">
                        ₹{profitProj.costBreakdownPerHectare.fertilizersAndNutrients.toLocaleString("en-IN")}
                      </p>
                    </div>
                    <div className="rounded-lg bg-[#fafbf8] p-2">
                      <p className="text-muted">{t("costIrrig")}</p>
                      <p className="font-bold text-[#182820]">
                        ₹{profitProj.costBreakdownPerHectare.irrigationAndPower.toLocaleString("en-IN")}
                      </p>
                    </div>
                    <div className="rounded-lg bg-[#fafbf8] p-2">
                      <p className="text-muted">{t("costPest")}</p>
                      <p className="font-bold text-[#182820]">
                        ₹{profitProj.costBreakdownPerHectare.pesticidesAndWeeding.toLocaleString("en-IN")}
                      </p>
                    </div>
                    <div className="rounded-lg bg-[#fafbf8] p-2">
                      <p className="text-muted">{t("costLabor")}</p>
                      <p className="font-bold text-[#182820]">
                        ₹{profitProj.costBreakdownPerHectare.laborAndHarvesting.toLocaleString("en-IN")}
                      </p>
                    </div>
                    <div className="rounded-lg bg-[#fafbf8] p-2">
                      <p className="text-muted">{t("costHolding")}</p>
                      <p className="font-bold text-[#182820]">
                        ₹{profitProj.costBreakdownPerHectare.durationAndHolding.toLocaleString("en-IN")}
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 rounded-lg border border-brand/10 bg-[#fafbf8] p-3">
                    <p className="text-[11px] font-bold text-brand">
                      {t("whyProfitProjection")}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[#182820]">
                      {profitProj.explanation}
                    </p>
                    {profitProj.keyFactors.length > 0 && (
                      <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[11px] text-[#182820]/90">
                        {profitProj.keyFactors.map((f, i) => (
                          <li key={i}>{f}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <p className="mt-2.5 border-t border-brand/10 pt-2 text-[11px] text-muted italic">
                    {t("aiDisclaimerNote")}
                  </p>
                </div>
              </div>
            )}

            {/* 3 Live KPI Cards */}
            <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="rounded-2xl border border-brand/10 bg-[#fafbf8] p-5">
                <p className="text-xs font-semibold text-muted">
                  {t("kpiAvgModal", { state: place.state })}
                </p>
                <p className="mt-1 font-bree text-3xl text-[#182820]">
                  ₹{data.stats.avgModalPrice.toLocaleString("en-IN")}/qt
                </p>
                <p className="mt-1 text-xs text-muted">
                  {t("kpiRange", {
                    min: data.stats.minPrice.toLocaleString("en-IN"),
                    max: data.stats.maxPrice.toLocaleString("en-IN"),
                  })}
                </p>
              </div>

              <div className="rounded-2xl border border-brand/10 bg-[#fafbf8] p-5">
                <p className="text-xs font-semibold text-muted">
                  {t("kpiSpread")}
                </p>
                <p className="mt-1 font-bree text-3xl text-[#182820]">
                  {data.stats.spreadPct}%
                </p>
                <p className="mt-1 text-xs text-muted">
                  {t("kpiSpreadSub", {
                    count: data.totalRecords,
                    state: place.state,
                  })}
                </p>
              </div>

              <div className="rounded-2xl border border-brand/10 bg-[#fafbf8] p-5">
                <p className="text-xs font-semibold text-muted">
                  {t("kpiBestMandi", { state: place.state })}
                </p>
                <p className="mt-1 truncate font-bree text-2xl text-[#182820]">
                  {data.stats.bestMandi.market}
                </p>
                <p className="mt-1 text-xs font-semibold text-brand">
                  ₹{data.stats.bestMandi.modalPrice.toLocaleString("en-IN")}/qt ·{" "}
                  {data.stats.bestMandi.district || data.stats.bestMandi.state}
                </p>
              </div>
            </div>

            {/* Paginated APMC Table (10 per page) */}
            <div className="mt-5 overflow-x-auto rounded-xl border border-brand/10">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="bg-mint-light text-xs font-bold text-brand-dark">
                  <tr>
                    <th className="px-4 py-3">{t("colMandi")}</th>
                    <th className="px-4 py-3">{t("colDistrict")}</th>
                    <th className="px-4 py-3">{t("colVariety")}</th>
                    <th className="px-4 py-3 text-right">{t("colMin")}</th>
                    <th className="px-4 py-3 text-right">{t("colMax")}</th>
                    <th className="px-4 py-3 text-right">{t("colModal")}</th>
                    <th className="px-4 py-3">{t("colDate")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand/10 bg-white">
                  {paginatedMarkets.map((m, idx) => (
                    <tr
                      key={`${m.market}-${m.variety}-${m.updatedAt}-${idx}`}
                      className="hover:bg-mint-light/40"
                    >
                      <td className="px-4 py-2.5 font-semibold text-[#182820]">
                        {m.market}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-muted">
                        {m.district || m.state}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-muted">
                        {m.variety || "—"}
                      </td>
                      <td className="px-4 py-2.5 text-right text-xs text-muted">
                        {m.minPrice != null
                          ? `₹${m.minPrice.toLocaleString("en-IN")}`
                          : "—"}
                      </td>
                      <td className="px-4 py-2.5 text-right text-xs text-muted">
                        {m.maxPrice != null
                          ? `₹${m.maxPrice.toLocaleString("en-IN")}`
                          : "—"}
                      </td>
                      <td className="px-4 py-2.5 text-right font-bold text-brand">
                        ₹{m.modalPrice.toLocaleString("en-IN")}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-muted">
                        {formatShortDate(m.updatedAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {totalMarkets > PAGE_SIZE && (
              <div className="mt-4 flex flex-col items-center justify-between gap-3 rounded-xl border border-brand/10 bg-[#fafbf8] px-4 py-3 sm:flex-row">
                <p className="text-xs font-medium text-muted">
                  {t("showingMandis", {
                    from: startIdx + 1,
                    to: Math.min(startIdx + PAGE_SIZE, totalMarkets),
                    total: totalMarkets,
                    state: place.state,
                  })}
                </p>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safePage === 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="cursor-pointer rounded-lg border border-brand/20 bg-white px-3 py-1.5 text-xs font-semibold text-brand transition hover:bg-mint-light disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {t("prev")}
                  </button>

                  {pageNumbers.map((num, idx) =>
                    num === "ellipsis" ? (
                      <span
                        key={`dots-${idx}`}
                        className="px-1.5 text-xs font-bold text-muted"
                      >
                        …
                      </span>
                    ) : (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setCurrentPage(num)}
                        className={`size-8 cursor-pointer rounded-lg text-xs font-bold transition ${
                          num === safePage
                            ? "bg-brand text-white"
                            : "border border-brand/15 bg-white text-muted hover:bg-mint-light hover:text-brand"
                        }`}
                      >
                        {num}
                      </button>
                    )
                  )}

                  <button
                    type="button"
                    disabled={safePage === totalPages}
                    onClick={() =>
                      setCurrentPage((p) => Math.min(totalPages, p + 1))
                    }
                    className="cursor-pointer rounded-lg border border-brand/20 bg-white px-3 py-1.5 text-xs font-semibold text-brand transition hover:bg-mint-light disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {t("next")}
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}

export default MarketsPage;
