import { useState, useRef, useMemo, type ChangeEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { CROP_DATABASE, PRESET_LOCATIONS } from "../../data/agriData";
import { useLocationContext } from "../../context/LocationContext";
import { getCropRecommendations } from "../../utils/cropMarket";
import AutocompleteInput from "../common/AutocompleteInput";
import { useAutoTranslateAi } from "../../hooks/useAutoTranslateAi";
import SpeakButton from "../common/SpeakButton";

type RankedCrop = {
  id: string;
  name: string;
  displayName: string;
  subtitle: string;
  season: string;
  category: string;
  score: number;
  expectedProfitPerAcre: number;
  avgPricePerQt: number;
  accentColor: string;
};

type SoilImageAnalysis = {
  soilType: string;
  texture: string;
  color: string;
  moistureState: string;
  organicMatterCue: string;
  structureAndDrainage: string;
  nitrogen: number;
  phosphorus: number;
  potassium: number;
  ph: number;
  organicCarbon: string;
  salinityRisk: string;
  confidence: string;
  chemicalNotes: string;
  isDemo?: boolean;
};

function computeSuitabilityScore(
  crop: (typeof CROP_DATABASE)[number],
  n: number,
  p: number,
  k: number,
  ph: number
): number {
  const scoreRange = (val: number, [min, max]: [number, number], spread: number) => {
    if (val >= min && val <= max) return 100;
    const dist = val < min ? min - val : val - max;
    return Math.max(20, Math.round(100 - (dist / spread) * 100));
  };

  const sN = scoreRange(n, crop.optimalN, 50);
  const sP = scoreRange(p, crop.optimalP, 35);
  const sK = scoreRange(k, crop.optimalK, 80);
  const sPH = scoreRange(ph, crop.optimalPH, 1.8);
  return Math.round(sN * 0.3 + sP * 0.25 + sK * 0.25 + sPH * 0.2);
}

function CropAdvisorPage() {
  const { t } = useTranslation("cropAdvisor");
  const navigate = useNavigate();
  const { place } = useLocationContext();
  const reportInputRef = useRef<HTMLInputElement>(null);
  const soilPhotoInputRef = useRef<HTMLInputElement>(null);
  const [openMenuCropId, setOpenMenuCropId] = useState<string | null>(null);

  const [region, setRegion] = useState(place.zone || PRESET_LOCATIONS[0].zone);
  const [seasonFilter, setSeasonFilter] = useState<"All" | "Kharif" | "Rabi" | "Zaid">("All");
  const [hasLabReport, setHasLabReport] = useState(false);

  const [nitrogen, setNitrogen] = useState(52);
  const [phosphorus, setPhosphorus] = useState(44);
  const [potassium, setPotassium] = useState(120);
  const [ph, setPh] = useState(6.8);
  const [areaAcres, setAreaAcres] = useState(2);
  const [analyzing, setAnalyzing] = useState(false);
  const [reportStatus, setReportStatus] = useState<string | null>(null);

  // Soil photo analysis state (used when user does NOT have a soil lab report)
  const [soilPhotoPreview, setSoilPhotoPreview] = useState<string | null>(null);
  const [soilPhotoMime, setSoilPhotoMime] = useState<string>("image/jpeg");
  const [soilPhotoName, setSoilPhotoName] = useState<string | null>(null);
  const [soilAnalyzing, setSoilAnalyzing] = useState(false);
  const [soilAnalysis, setSoilAnalysis] = useState<SoilImageAnalysis | null>(null);
  useAutoTranslateAi(soilAnalysis, setSoilAnalysis);
  const [soilError, setSoilError] = useState<string | null>(null);

  const regionOptions = useMemo(
    () =>
      PRESET_LOCATIONS.map((loc) => ({
        value: loc.zone,
        label: loc.zone,
        subtitle: `${loc.city}, ${loc.state}`,
        badge: loc.state,
      })),
    []
  );

  const computeTopCrops = (
    liveMap = new Map<string, { price: number; profit: number }>(),
    n = nitrogen,
    p = phosphorus,
    k = potassium,
    soilPh = ph
  ): RankedCrop[] => {
    const candidates = CROP_DATABASE.filter(
      (c) => seasonFilter === "All" || c.season === seasonFilter
    );
    return candidates
      .map((c) => {
        const live = liveMap.get(c.name.toLowerCase());
        const avgPricePerQt = live?.price ?? c.avgPricePerQt;
        const expectedProfitPerAcre =
          live?.profit ?? c.yieldQtPerAcre * c.avgPricePerQt - c.costPerAcre;
        const score = computeSuitabilityScore(c, n, p, k, soilPh);
        return {
          id: c.id,
          name: c.name,
          displayName: c.displayName,
          subtitle: c.subtitle,
          season: c.season,
          category: c.category,
          score,
          expectedProfitPerAcre,
          avgPricePerQt,
          accentColor: c.accentColor,
        };
      })
      .sort(
        (a, b) =>
          b.score - a.score || b.expectedProfitPerAcre - a.expectedProfitPerAcre
      )
      .slice(0, 5);
  };

  const [results, setResults] = useState<RankedCrop[]>(() => computeTopCrops());

  const runSoilImageAnalysis = async (dataUrl: string, mimeType: string) => {
    setSoilAnalyzing(true);
    setSoilError(null);
    const locationLabel = [region, place.city, place.state]
      .filter((v, i, arr) => Boolean(v) && arr.indexOf(v) === i)
      .join(", ");

    try {
      const language = (localStorage.getItem("agronomy_lang") || "en").slice(0, 2);
      const res = await fetch("/api/analyze-soil-image", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-App-Language": language,
        },
        body: JSON.stringify({
          imageBase64: dataUrl,
          mimeType,
          location: locationLabel || "India",
          language,
        }),
      });
      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errBody.error || "Failed to analyze soil image");
      }
      const data = (await res.json()) as SoilImageAnalysis;
      setSoilAnalysis(data);
      setNitrogen(data.nitrogen);
      setPhosphorus(data.phosphorus);
      setPotassium(data.potassium);
      setPh(data.ph);
      setResults(
        computeTopCrops(
          new Map(),
          data.nitrogen,
          data.phosphorus,
          data.potassium,
          data.ph
        )
      );
    } catch (err) {
      setSoilError(err instanceof Error ? err.message : "Soil analysis failed");
    } finally {
      setSoilAnalyzing(false);
    }
  };

  const handleSoilPhotoUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSoilPhotoName(file.name);
    setSoilPhotoMime(file.type || "image/jpeg");

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result ?? "");
      setSoilPhotoPreview(dataUrl);
      void runSoilImageAnalysis(dataUrl, file.type || "image/jpeg");
    };
    reader.readAsDataURL(file);
  };

  const handleClearSoilPhoto = () => {
    setSoilPhotoPreview(null);
    setSoilPhotoName(null);
    setSoilAnalysis(null);
    setSoilError(null);
    if (soilPhotoInputRef.current) soilPhotoInputRef.current.value = "";
  };

  const handleLabReportUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setReportStatus(t("parsingReport"));

    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const res = await fetch("/api/parse-soil-report", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            imageBase64: String(reader.result ?? ""),
            mimeType: file.type,
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as {
            nitrogen?: number;
            phosphorus?: number;
            potassium?: number;
            ph?: number;
            isDemo?: boolean;
          };
          if (typeof data.nitrogen === "number") setNitrogen(data.nitrogen);
          if (typeof data.phosphorus === "number") setPhosphorus(data.phosphorus);
          if (typeof data.potassium === "number") setPotassium(data.potassium);
          if (typeof data.ph === "number") setPh(data.ph);
          setReportStatus(
            data.isDemo
              ? t("filledDemo", { file: file.name })
              : t("filledLive", { file: file.name })
          );
          return;
        }
      } catch {
        // fallback below
      }
      setNitrogen(64);
      setPhosphorus(48);
      setPotassium(132);
      setPh(6.5);
      setReportStatus(t("filledDemo", { file: file.name }));
    };
    reader.readAsDataURL(file);
  };

  const handleAnalyze = async () => {
    if (!hasLabReport && !soilAnalysis && !soilPhotoPreview) {
      setSoilError(t("uploadFirstHint"));
      return;
    }

    setAnalyzing(true);
    const liveMap = new Map<string, { price: number; profit: number }>();

    try {
      const stateName = region.split(",")[1]?.trim().split(" ")[0] || place.state;
      const apiData = await getCropRecommendations(stateName, areaAcres);
      apiData.recommendations.forEach((r) => {
        liveMap.set(r.crop.toLowerCase(), {
          price: r.projectedHarvestPricePerQuintal,
          profit: r.expectedProfitPerAcre,
        });
      });
    } catch {
      // use local profitability baseline gracefully
    }

    setResults(computeTopCrops(liveMap));
    setAnalyzing(false);
  };

  return (
    <main className="mx-auto flex max-w-[1440px] flex-col gap-5 px-4 pt-5 xl:px-6">
      <div className="rounded-2xl border border-brand/10 bg-white p-6 shadow-xs">
        <p className="font-sans text-[11px] font-bold tracking-[1.2px] text-muted uppercase">
          {t("eyebrow", { count: CROP_DATABASE.length })}
        </p>
        <h1 className="font-bree text-3xl text-[#182820]">{t("title")}</h1>

        <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Soil & Climate Inputs */}
          <div className="rounded-2xl border border-brand/10 bg-[#fafbf8] p-5 lg:col-span-6">
            <h2 className="font-bree text-lg text-[#182820]">
              {t("inputsTitle")}
            </h2>

            <div className="mt-4">
              <label className="mb-1 block text-xs font-semibold text-muted">
                {t("regionLabel")}
              </label>
              <AutocompleteInput
                value={region}
                onChange={setRegion}
                onSelect={(opt) => setRegion(opt.value)}
                options={regionOptions}
                allowCustom
                maxResults={10}
                placeholder={t("regionPlaceholder")}
              />
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-xs font-semibold text-muted">
                {t("seasonLabel")}
              </span>
              {(["All", "Kharif", "Rabi", "Zaid"] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSeasonFilter(s)}
                  className={`cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition ${
                    seasonFilter === s
                      ? "bg-brand text-white"
                      : "border border-brand/15 bg-white text-muted hover:text-brand"
                  }`}
                >
                  {s === "All" ? t("all") : s}
                </button>
              ))}
            </div>

            {/* Lab Report Checkbox Gate */}
            <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border border-brand/15 bg-white px-4 py-3 transition hover:border-brand/35">
              <input
                type="checkbox"
                checked={hasLabReport}
                onChange={(e) => {
                  setHasLabReport(e.target.checked);
                  setSoilError(null);
                }}
                className="mt-0.5 size-4 shrink-0 cursor-pointer rounded accent-[#1b4d2e]"
              />
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#182820]">
                  {t("hasLabReport")}
                </p>
                <p className="mt-0.5 text-[11px] leading-snug text-muted">
                  {hasLabReport ? t("hasLabReportHint") : t("noLabReportHint")}
                </p>
              </div>
            </label>

            {hasLabReport ? (
              <>
                {/* Optional Lab Report Upload */}
                <div
                  onClick={() => reportInputRef.current?.click()}
                  className="mt-4 flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-brand/30 bg-white px-4 py-3 transition hover:bg-mint-light/60"
                >
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-mint text-brand">
                    <svg className="size-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                    </svg>
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#182820]">
                      {t("uploadLab")}
                    </p>
                    <p className="truncate text-[11px] text-muted">
                      {reportStatus ?? t("uploadLabHint")}
                    </p>
                  </div>
                  <input
                    ref={reportInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleLabReportUpload}
                    className="hidden"
                  />
                </div>

                {/* Manual NPK & pH Sliders */}
                <div className="mt-5 space-y-4">
                  <div>
                    <div className="flex justify-between text-xs font-semibold">
                      <span className="text-[#182820]">{t("nitrogen")}</span>
                      <span className="text-brand">{nitrogen} kg/ha</span>
                    </div>
                    <input
                      type="range"
                      min={10}
                      max={140}
                      value={nitrogen}
                      onChange={(e) => setNitrogen(Number(e.target.value))}
                      className="mt-1.5 w-full accent-[#1b4d2e]"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-semibold">
                      <span className="text-[#182820]">{t("phosphorus")}</span>
                      <span className="text-brand">{phosphorus} kg/ha</span>
                    </div>
                    <input
                      type="range"
                      min={10}
                      max={100}
                      value={phosphorus}
                      onChange={(e) => setPhosphorus(Number(e.target.value))}
                      className="mt-1.5 w-full accent-[#1b4d2e]"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-semibold">
                      <span className="text-[#182820]">{t("potassium")}</span>
                      <span className="text-brand">{potassium} kg/ha</span>
                    </div>
                    <input
                      type="range"
                      min={40}
                      max={200}
                      value={potassium}
                      onChange={(e) => setPotassium(Number(e.target.value))}
                      className="mt-1.5 w-full accent-[#1b4d2e]"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-semibold">
                      <span className="text-[#182820]">{t("soilPh")}</span>
                      <span className="text-brand">{ph.toFixed(1)}</span>
                    </div>
                    <input
                      type="range"
                      min={4.5}
                      max={8.5}
                      step={0.1}
                      value={ph}
                      onChange={(e) => setPh(Number(e.target.value))}
                      className="mt-1.5 w-full accent-[#1b4d2e]"
                    />
                  </div>
                </div>
              </>
            ) : (
              /* Soil Photo Upload & AI Physical/Chemical Analysis */
              <div className="mt-4 space-y-3">
                <input
                  ref={soilPhotoInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleSoilPhotoUpload}
                  className="hidden"
                />

                {!soilPhotoPreview ? (
                  <div
                    onClick={() => soilPhotoInputRef.current?.click()}
                    className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-brand/25 bg-white px-4 py-6 text-center transition hover:border-brand/50 hover:bg-mint-light/50"
                  >
                    <div className="flex size-11 items-center justify-center rounded-xl bg-mint text-brand">
                      <svg className="size-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                    </div>
                    <p className="mt-2.5 text-xs font-bold text-[#182820]">
                      {t("uploadSoilPhoto")}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted">
                      {t("uploadSoilPhotoHint")}
                    </p>
                  </div>
                ) : (
                  <div className="overflow-hidden rounded-xl border border-brand/15 bg-white">
                    <div className="relative h-36 w-full bg-[#eef2eb]">
                      <img
                        src={soilPhotoPreview}
                        alt={soilPhotoName ?? "Soil sample"}
                        className="h-full w-full object-cover"
                      />
                      <div className="absolute right-2 bottom-2 flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => soilPhotoInputRef.current?.click()}
                          className="cursor-pointer rounded-lg bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-[#182820] shadow-xs hover:bg-white"
                        >
                          {t("changePhoto")}
                        </button>
                        <button
                          type="button"
                          onClick={handleClearSoilPhoto}
                          className="cursor-pointer rounded-lg bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-red-700 shadow-xs hover:bg-white"
                        >
                          {t("removePhoto")}
                        </button>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-brand/10 px-3 py-2">
                      <span className="truncate text-[11px] font-semibold text-muted">
                        {soilPhotoName}
                      </span>
                      <button
                        type="button"
                        disabled={soilAnalyzing}
                        onClick={() =>
                          void runSoilImageAnalysis(soilPhotoPreview, soilPhotoMime)
                        }
                        className="cursor-pointer rounded-lg border border-brand/20 bg-mint-light px-2.5 py-1 text-[11px] font-semibold text-brand transition hover:bg-mint disabled:opacity-60"
                      >
                        {t("reanalyzeSoil")}
                      </button>
                    </div>
                  </div>
                )}

                {soilAnalyzing && (
                  <div className="flex items-center gap-2 rounded-xl border border-brand/15 bg-white px-3.5 py-3 text-xs font-semibold text-brand">
                    <span className="inline-block size-3.5 animate-spin rounded-full border-2 border-brand/30 border-t-brand" />
                    {t("analyzingSoilPhoto")}
                  </div>
                )}

                {soilError && (
                  <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                    {soilError}
                  </div>
                )}

                {soilAnalysis && !soilAnalyzing && (
                  <div className="space-y-3 rounded-xl border border-brand/15 bg-white p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-bold text-[#182820]">
                        {t("soilAnalysisTitle")}
                      </p>
                      <div className="flex items-center gap-2">
                        <SpeakButton
                          text={`${soilAnalysis.soilType}. ${soilAnalysis.color}, ${soilAnalysis.texture}. Nitrogen ${soilAnalysis.nitrogen}, Phosphorus ${soilAnalysis.phosphorus}, Potassium ${soilAnalysis.potassium}, pH ${soilAnalysis.ph.toFixed(1)}. ${soilAnalysis.chemicalNotes}`}
                        />
                        <span className="rounded-full bg-mint px-2.5 py-0.5 text-[10px] font-bold text-brand">
                          {soilAnalysis.isDemo
                            ? t("demoEstimateBadge")
                            : t("liveEstimateBadge", {
                                confidence: soilAnalysis.confidence,
                              })}
                        </span>
                      </div>
                    </div>

                    {/* Physical Properties */}
                    <div className="rounded-lg bg-[#fafbf8] p-3">
                      <p className="text-[11px] font-bold tracking-wide text-brand uppercase">
                        {t("physicalPropsTitle")}
                      </p>
                      <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-2 text-[11px]">
                        <div>
                          <span className="text-muted">{t("soilType")}: </span>
                          <span className="font-semibold text-[#182820]">
                            {soilAnalysis.soilType}
                          </span>
                        </div>
                        <div>
                          <span className="text-muted">{t("color")}: </span>
                          <span className="font-semibold text-[#182820]">
                            {soilAnalysis.color}
                          </span>
                        </div>
                        <div>
                          <span className="text-muted">{t("texture")}: </span>
                          <span className="font-semibold text-[#182820]">
                            {soilAnalysis.texture}
                          </span>
                        </div>
                        <div>
                          <span className="text-muted">{t("moisture")}: </span>
                          <span className="font-semibold text-[#182820]">
                            {soilAnalysis.moistureState}
                          </span>
                        </div>
                        <div className="col-span-2">
                          <span className="text-muted">{t("organicCue")}: </span>
                          <span className="font-semibold text-[#182820]">
                            {soilAnalysis.organicMatterCue}
                          </span>
                        </div>
                        <div className="col-span-2">
                          <span className="text-muted">{t("structureDrainage")}: </span>
                          <span className="font-semibold text-[#182820]">
                            {soilAnalysis.structureAndDrainage}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Estimated Chemical Properties */}
                    <div className="rounded-lg bg-mint-light/60 p-3">
                      <p className="text-[11px] font-bold tracking-wide text-brand uppercase">
                        {t("chemicalPropsTitle")}
                      </p>
                      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                        <div className="rounded-lg bg-white px-2.5 py-2 text-center shadow-2xs">
                          <p className="text-[10px] font-semibold text-muted">N</p>
                          <p className="font-bree text-sm text-[#182820]">
                            {soilAnalysis.nitrogen}
                          </p>
                          <p className="text-[9px] text-muted">kg/ha</p>
                        </div>
                        <div className="rounded-lg bg-white px-2.5 py-2 text-center shadow-2xs">
                          <p className="text-[10px] font-semibold text-muted">P</p>
                          <p className="font-bree text-sm text-[#182820]">
                            {soilAnalysis.phosphorus}
                          </p>
                          <p className="text-[9px] text-muted">kg/ha</p>
                        </div>
                        <div className="rounded-lg bg-white px-2.5 py-2 text-center shadow-2xs">
                          <p className="text-[10px] font-semibold text-muted">K</p>
                          <p className="font-bree text-sm text-[#182820]">
                            {soilAnalysis.potassium}
                          </p>
                          <p className="text-[9px] text-muted">kg/ha</p>
                        </div>
                        <div className="rounded-lg bg-white px-2.5 py-2 text-center shadow-2xs">
                          <p className="text-[10px] font-semibold text-muted">pH</p>
                          <p className="font-bree text-sm text-[#182820]">
                            {soilAnalysis.ph.toFixed(1)}
                          </p>
                          <p className="text-[9px] text-muted">est.</p>
                        </div>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px]">
                        <span>
                          <span className="text-muted">{t("organicCarbon")}: </span>
                          <span className="font-semibold text-[#182820]">
                            {soilAnalysis.organicCarbon}
                          </span>
                        </span>
                        <span>
                          <span className="text-muted">{t("salinityRisk")}: </span>
                          <span className="font-semibold text-[#182820]">
                            {soilAnalysis.salinityRisk}
                          </span>
                        </span>
                      </div>
                      <p className="mt-2 text-[11px] leading-relaxed text-[#182820]">
                        {soilAnalysis.chemicalNotes}
                      </p>
                      <p className="mt-1.5 text-[10px] text-muted">
                        {t("estimateDisclaimer")}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Farm Plot Area (always visible) */}
            <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-brand/10 bg-white px-3.5 py-2.5">
              <span className="text-xs font-semibold text-muted">
                {t("farmArea")}
              </span>
              <input
                type="number"
                min={0.5}
                step={0.5}
                value={areaAcres}
                onChange={(e) =>
                  setAreaAcres(Math.max(0.5, Number(e.target.value) || 1))
                }
                className="w-20 rounded-lg border border-brand/20 px-2 py-1 text-right text-sm font-semibold text-[#182820]"
              />
            </div>

            <button
              type="button"
              onClick={handleAnalyze}
              disabled={analyzing || soilAnalyzing}
              className="mt-5 w-full cursor-pointer rounded-xl bg-brand px-4 py-3 text-sm font-semibold text-white transition hover:bg-brand-dark disabled:opacity-60"
            >
              {analyzing ? t("analyzingBtn") : t("analyzeBtn")}
            </button>
          </div>

          {/* Top Recommended Crops */}
          <div className="flex flex-col justify-between rounded-2xl border border-brand/10 bg-[#fafbf8] p-5 lg:col-span-6">
            <div>
              <div className="flex items-center justify-between">
                <h2 className="font-bree text-lg text-[#182820]">
                  {t("topCrops", { count: results.length })}
                </h2>
                <span className="rounded-full bg-cream px-2.5 py-0.5 text-[11px] font-semibold text-muted">
                  {t("rankedBy")}
                </span>
              </div>

              <div className="mt-4 space-y-2.5">
                <style>{`
                  @keyframes agronomyArrowNudge {
                    0%, 100% { transform: translateX(0); }
                    50% { transform: translateX(4px); }
                  }
                  .animate-arrow-nudge {
                    animation: agronomyArrowNudge 1.5s ease-in-out infinite;
                  }
                `}</style>
                {results.map((crop, idx) => {
                  const isMenuOpen = openMenuCropId === crop.id;
                  return (
                    <div
                      key={crop.id}
                      className="rounded-2xl border border-brand/10 bg-white p-3.5 shadow-xs transition hover:border-brand/25"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <span className="font-bree text-lg text-brand/70">
                            0{idx + 1}
                          </span>
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <h3 className="font-bree text-base text-[#182820]">
                                {crop.displayName}
                              </h3>
                              <span className="rounded-full bg-mint px-2 py-0.5 text-[10px] font-bold text-brand">
                                {t("matchBadge", { score: crop.score })}
                              </span>
                              <span className="rounded-full bg-cream px-2 py-0.5 text-[10px] font-semibold text-muted">
                                {crop.category}
                              </span>
                            </div>
                            <p className="mt-0.5 text-xs text-muted">
                              {crop.subtitle}
                            </p>
                            <p className="mt-0.5 text-xs font-semibold text-brand-dark">
                              {t("estProfit", {
                                profit: Math.round(
                                  crop.expectedProfitPerAcre * areaAcres
                                ).toLocaleString("en-IN"),
                                acres: areaAcres,
                                price: crop.avgPricePerQt.toLocaleString("en-IN"),
                              })}
                            </p>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <div
                            className="hidden h-11 w-16 shrink-0 items-center justify-center rounded-xl font-bree text-xs text-white sm:flex"
                            style={{ backgroundColor: crop.accentColor }}
                          >
                            {crop.season}
                          </div>
                          <button
                            type="button"
                            aria-expanded={isMenuOpen}
                            aria-label={t("nextStepAria", { crop: crop.displayName })}
                            onClick={() =>
                              setOpenMenuCropId((prev) =>
                                prev === crop.id ? null : crop.id
                              )
                            }
                            className={`group flex size-10 cursor-pointer items-center justify-center rounded-xl border transition ${
                              isMenuOpen
                                ? "border-brand bg-brand text-white"
                                : "border-brand/20 bg-mint-light/70 text-brand hover:border-brand hover:bg-mint"
                            }`}
                          >
                            <svg
                              className={`size-5 transition-transform duration-200 ${
                                isMenuOpen
                                  ? "rotate-90"
                                  : "animate-arrow-nudge group-hover:translate-x-1"
                              }`}
                              fill="none"
                              viewBox="0 0 24 24"
                              stroke="currentColor"
                              strokeWidth={2.2}
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="M13 7l5 5m0 0l-5 5m5-5H6"
                              />
                            </svg>
                          </button>
                        </div>
                      </div>

                      {isMenuOpen && (
                        <div className="mt-3 grid grid-cols-1 gap-2 border-t border-brand/10 pt-3 sm:grid-cols-2">
                          <button
                            type="button"
                            onClick={() =>
                              navigate(
                                `/smartIrrigation?crop=${encodeURIComponent(crop.name)}&auto=1`
                              )
                            }
                            className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-brand/15 bg-[#fafbf8] px-3.5 py-2.5 text-left transition hover:border-brand hover:bg-mint-light/70"
                          >
                            <div>
                              <p className="text-xs font-bold text-[#182820]">
                                {t("goIrrigationTitle")}
                              </p>
                              <p className="mt-0.5 text-[10px] text-muted">
                                {t("goIrrigationSub")}
                              </p>
                            </div>
                            <span className="text-sm font-bold text-brand">→</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              navigate(
                                `/markets?crop=${encodeURIComponent(crop.name)}`
                              )
                            }
                            className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-brand/15 bg-[#fafbf8] px-3.5 py-2.5 text-left transition hover:border-brand hover:bg-mint-light/70"
                          >
                            <div>
                              <p className="text-xs font-bold text-[#182820]">
                                {t("goMarketsTitle")}
                              </p>
                              <p className="mt-0.5 text-[10px] text-muted">
                                {t("goMarketsSub")}
                              </p>
                            </div>
                            <span className="text-sm font-bold text-brand">→</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="mt-4 rounded-xl border border-brand/10 bg-mint-light/90 p-4">
              <p className="text-xs font-bold text-brand">{t("whyTitle")}</p>
              <p className="mt-1 text-xs leading-relaxed text-[#182820]">
                {t("whyBody", {
                  count: CROP_DATABASE.length,
                  n: nitrogen,
                  p: phosphorus,
                  k: potassium,
                  ph: ph.toFixed(1),
                })}
              </p>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

export default CropAdvisorPage;
