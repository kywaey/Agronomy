import { useState, useEffect } from "react";
import type { CropRecommendation } from "../../types/cropMarket";
import { getCropRecommendations } from "../../utils/cropMarket";
import profitIcon from "../../assets/chart tile.svg";
import dropIcon from "../../assets/drop tile.svg";
import warningIcon from "../../assets/Vector.svg";
import { useTranslation } from "react-i18next";
import {
  researchSoilProfile,
  type SoilProfile,
} from "../../utils/soilMoisture";
import { useLocationContext } from "../../context/LocationContext";
import { useFarmLog } from "../../context/FarmLogContext";
import { CROP_DATABASE } from "../../data/agriData";

function Highlights() {
  const { coords, place, weather } = useLocationContext();
  const { entries } = useFarmLog();
  const { t, i18n } = useTranslation("highlights");
  const [topRec, setTopRec] = useState<CropRecommendation | null>(null);
  const [soilProfile, setSoilProfile] = useState<SoilProfile | null>(null);

  useEffect(() => {
    let cancelled = false;

    const loadMarketHighlight = async () => {
      try {
        const result = await getCropRecommendations(place.state, 1);
        if (!cancelled && result.recommendations.length > 0) {
          setTopRec(result.recommendations[0]);
          return;
        }
      } catch {
        // backend offline or API key not set — fallback to realistic seed data
      }

      if (!cancelled) {
        const fallback = CROP_DATABASE[0];
        setTopRec({
          crop: fallback.name,
          season: fallback.season,
          projectedHarvestPricePerQuintal: fallback.avgPricePerQt,
          yieldQuintalsPerAcre: fallback.yieldQtPerAcre,
          costPerAcre: fallback.costPerAcre,
          expectedProfitPerAcre:
            fallback.yieldQtPerAcre * fallback.avgPricePerQt -
            fallback.costPerAcre,
          expectedProfit:
            fallback.yieldQtPerAcre * fallback.avgPricePerQt -
            fallback.costPerAcre,
          confidence: "medium",
          nearbyMarkets: [
            {
              market: fallback.bestMandi,
              modalPrice: fallback.highestOffer,
              updatedAt: new Date().toISOString(),
            },
          ],
        });
      }
    };

    void loadMarketHighlight();
    return () => {
      cancelled = true;
    };
  }, [place.state]);

  useEffect(() => {
    let cancelled = false;
    const lang: "en" | "hi" | "bn" = i18n.resolvedLanguage?.startsWith("hi")
      ? "hi"
      : i18n.resolvedLanguage?.startsWith("bn")
        ? "bn"
        : "en";

    const loadSoil = async () => {
      try {
        const profile = await researchSoilProfile(
          coords.latitude,
          coords.longitude,
          weather.soilMoisturePercent,
          lang
        );
        if (!cancelled) setSoilProfile(profile);
      } catch {
        if (!cancelled) setSoilProfile(null);
      }
    };

    void loadSoil();
    return () => {
      cancelled = true;
    };
  }, [coords.latitude, coords.longitude, weather.soilMoisturePercent, i18n.resolvedLanguage]);

  const now = new Date();
  const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate()
  ).padStart(2, "0")}`;
  const nextIrrigation = [...entries]
    .filter(
      (e) =>
        e.activity === "Irrigation" &&
        e.status === "Scheduled" &&
        e.date >= todayIso
    )
    .sort((a, b) => a.date.localeCompare(b.date))[0];

  const moisturePct = weather.soilMoisturePercent ?? 68;
  const moistureStatusLabel =
    moisturePct < 20
      ? "Low"
      : moisturePct <= 75
        ? "Optimal"
        : "High";

  const activeAlert = (() => {
    if ((weather.dailyRainSum ?? 0) >= 35) {
      return {
        title: t("rainAlert"),
        care: t("rainCare"),
      };
    }
    if ((weather.dailyRainSum ?? 0) >= 10) {
      return {
        title: t("rainAlert"),
        care: t("rainCare"),
      };
    }
    if ((weather.maxTemperature ?? 0) >= 38) {
      return {
        title: t("heatAlert"),
        care: t("heatCare"),
      };
    }
    if (moisturePct < 15) {
      return {
        title: t("dryAlert"),
        care: t("dryCare"),
      };
    }
    if (weather.loading) {
      return {
        title: t("loadingAlert"),
        care: t("loadingCare"),
      };
    }
    return {
      title: t("normalAlert"),
      care: t("normalCare"),
    };
  })();

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
      {/* Mandi Highlight */}
      <div className="flex items-center gap-3.5 rounded-xl border border-brand/10 border-l-[4px] border-l-brand bg-[#EDF5ED] p-4 shadow-xs">
        <img src={profitIcon} alt="" className="size-12 shrink-0" />
        <div className="min-w-0">
          <p className="font-sans text-xs font-semibold text-muted">
            {t("mandihighlight")}
          </p>
          <h2 className="truncate font-bree text-[21px] leading-tight text-[#182820]">
            {topRec
              ? `${topRec.crop} ₹${topRec.projectedHarvestPricePerQuintal.toLocaleString("en-IN")}/qt`
              : "Loading..."}
          </h2>
          <p className="mt-0.5 truncate font-sans text-xs text-muted">
            {t("highdemand")} ·{" "}
            {topRec?.nearbyMarkets?.[0]?.market ?? `${place.city} APMC`}
          </p>
        </div>
      </div>

      {/* Soil Moisture Status */}
      <div className="flex items-center gap-3.5 rounded-xl border border-[#075985]/10 border-l-[4px] border-l-[#075985] bg-[#EBF3FA] p-4 shadow-xs">
        <img src={dropIcon} alt="" className="size-12 shrink-0" />
        <div className="min-w-0">
          <p className="font-sans text-xs font-semibold text-muted">
            {t("moisture")}
          </p>
          <h2 className="truncate font-bree text-[21px] leading-tight text-[#182820]">
            {moisturePct}% {moistureStatusLabel}
          </h2>
          <p className="mt-0.5 truncate font-sans text-xs text-muted">
            {soilProfile?.profileAvailable
              ? soilProfile.summary
              : nextIrrigation
                ? t("nextCycleScheduled", {
                    crop: nextIrrigation.crop,
                    date: nextIrrigation.date,
                  })
                : t("nextCycleNone")}
          </p>
        </div>
      </div>

      {/* Active Alerts */}
      <div className="flex items-center gap-3.5 rounded-xl border border-[#BF851D]/15 border-l-[4px] border-l-[#BF851D] bg-[#FAEFE2] p-4 shadow-xs">
        <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-[#f3dfbc]">
          <img src={warningIcon} alt="" className="size-5" />
        </div>
        <div className="min-w-0">
          <p className="font-sans text-xs font-semibold text-muted">
            {t("activeAlerts")}
          </p>
          <h2 className="truncate font-bree text-[21px] leading-tight text-[#182820]">
            {activeAlert.title}
          </h2>
          <p className="mt-0.5 truncate font-sans text-xs text-[#805409]">
            {activeAlert.care}
          </p>
        </div>
      </div>
    </div>
  );
}

export default Highlights;
