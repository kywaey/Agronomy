import { useState, useRef, useMemo, type ChangeEvent } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  PEST_WEED_LIBRARY,
  type PestWeedEntry,
} from "../../data/agriData";
import { useLocationContext } from "../../context/LocationContext";
import { useFarmLog } from "../../context/FarmLogContext";
import AutocompleteInput from "../common/AutocompleteInput";
import SpeakButton from "../common/SpeakButton";
import { useAutoTranslateAi } from "../../hooks/useAutoTranslateAi";

type DetailedPestGuide = {
  name: string;
  scientificName: string;
  overview: string;
  identificationSigns: string[];
  economicThreshold: string;
  preventionSteps: string[];
  organicProtocol: string[];
  chemicalProtocol: string[];
  safetyNotes: string[];
  monitoringSchedule: string;
  isDemo?: boolean;
};

function openPestGuidePdf(guide: DetailedPestGuide, entry: PestWeedEntry, locationText: string) {
  const win = window.open("", "_blank", "width=850,height=960");
  if (!win) return;

  const esc = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const listHtml = (items: string[]) =>
    `<ul>${items.map((item) => `<li>${esc(item)}</li>`).join("")}</ul>`;

  win.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Agronomy IPM Guide — ${esc(guide.name)}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; max-width: 780px; margin: 28px auto; padding: 0 20px; color: #182820; line-height: 1.55; }
    .header { border-bottom: 3px solid #1b4d2e; padding-bottom: 12px; margin-bottom: 18px; }
    .eyebrow { font-size: 11px; font-weight: 700; letter-spacing: 1px; color: #1b4d2e; text-transform: uppercase; }
    h1 { margin: 4px 0 2px; font-size: 26px; color: #182820; }
    .sci { font-style: italic; color: #5b6961; font-size: 14px; }
    .meta { margin-top: 8px; font-size: 12px; color: #47544d; }
    .badge { display: inline-block; padding: 2px 10px; border-radius: 999px; font-size: 11px; font-weight: 700; background: #e3f3e8; color: #1b4d2e; margin-right: 6px; }
    .badge-risk { background: #fbebeb; color: #9d242a; }
    h2 { font-size: 15px; color: #1b4d2e; margin: 20px 0 6px; border-bottom: 1px solid #dceadf; padding-bottom: 3px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-top: 12px; }
    .panel { border-radius: 10px; padding: 12px 14px; border: 1px solid #dceadf; background: #f8fbf6; }
    .panel-chem { border-color: #e6c47e; background: #fff9ee; }
    .panel h3 { margin: 0 0 6px; font-size: 14px; color: #1b4d2e; }
    .panel-chem h3 { color: #7c4d09; }
    ul { margin: 6px 0 0; padding-left: 18px; font-size: 13px; }
    li { margin-bottom: 4px; }
    .threshold { background: #eef7ef; border-left: 4px solid #1b4d2e; padding: 10px 12px; border-radius: 6px; font-size: 13px; margin-top: 10px; }
    .safety { background: #fdf5e8; border: 1px solid #e6c47e; border-radius: 8px; padding: 10px 14px; margin-top: 14px; }
    .footer { margin-top: 24px; padding-top: 10px; border-top: 1px solid #dceadf; font-size: 11px; color: #5b6961; }
    .print-btn { margin-top: 14px; padding: 9px 18px; background: #1b4d2e; color: #fff; border: 0; border-radius: 8px; font-weight: 600; cursor: pointer; font-size: 13px; }
    @media print { .print-btn { display: none; } body { margin: 12px auto; } }
  </style>
</head>
<body>
  <div class="header">
    <div class="eyebrow">Agronomy · Detailed Integrated Pest Management Guide</div>
    <h1>${esc(guide.name)}</h1>
    <div class="sci">${esc(guide.scientificName)}</div>
    <div class="meta">
      <span class="badge">${esc(entry.category)}</span>
      <span class="badge badge-risk">${esc(entry.riskLevel)}</span>
      Affected Crops: ${esc(entry.affectedCrops.join(", "))} · Region: ${esc(locationText)} · Generated ${esc(new Date().toLocaleDateString("en-IN"))}
    </div>
  </div>

  <h2>Overview & Biology</h2>
  <p style="font-size:13px;margin:4px 0;">${esc(guide.overview)}</p>
  <div class="threshold"><b>Action / Economic Threshold:</b> ${esc(guide.economicThreshold)}</div>

  <h2>Field Scouting & Identification Signs</h2>
  ${listHtml(guide.identificationSigns)}

  <h2>Cultural & Mechanical Prevention</h2>
  ${listHtml(guide.preventionSteps)}

  <div class="grid">
    <div class="panel">
      <h3>Organic & Biological Control (Recommended First)</h3>
      ${listHtml(guide.organicProtocol)}
    </div>
    <div class="panel panel-chem">
      <h3>Label-Safe Chemical Control (If Threshold Exceeded)</h3>
      ${listHtml(guide.chemicalProtocol)}
    </div>
  </div>

  <div class="safety">
    <b style="font-size:13px;color:#7c4d09;">Farmer, Pollinator & Environmental Safety</b>
    ${listHtml(guide.safetyNotes)}
  </div>

  <h2>Follow-Up Monitoring Schedule</h2>
  <p style="font-size:13px;margin:4px 0;">${esc(guide.monitoringSchedule)}</p>

  <div class="footer">
    <i>Note: This detailed control guide was generated by Agronomy AI for educational and field-scouting reference. Always follow local agricultural university/extension guidance and exact product label directions before applying any chemical treatment.</i>
    <br />
    <button class="print-btn" onclick="window.print()">Download / Print PDF</button>
  </div>
</body>
</html>`);
  win.document.close();
}

function PestAndWeedPage() {
  const { t } = useTranslation("pestAndWeed");
  const { place } = useLocationContext();
  const { addEntry } = useFarmLog();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [filter, setFilter] = useState<"All" | "Insect Pests" | "Weeds">("All");
  const [query, setQuery] = useState("");
  const [uploadedPreview, setUploadedPreview] = useState<string | null>(null);
  const [identified, setIdentified] = useState<PestWeedEntry | null>(null);
  useAutoTranslateAi(identified, setIdentified);
  const [identifying, setIdentifying] = useState(false);

  // Detailed IPM control guide state
  const [detailedGuide, setDetailedGuide] = useState<DetailedPestGuide | null>(null);
  useAutoTranslateAi(detailedGuide, setDetailedGuide);
  const [guideLoading, setGuideLoading] = useState(false);
  const [guideError, setGuideError] = useState<string | null>(null);
  const [savedEntryId, setSavedEntryId] = useState<string | null>(null);

  const handleSavePestToLog = (entry: PestWeedEntry) => {
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
      now.getDate()
    ).padStart(2, "0")}`;
    const isWeed = entry.category === "Weeds";
    addEntry({
      crop: entry.affectedCrops?.[0] || "General",
      activity: isWeed ? "Weeding" : "Spraying",
      date: today,
      plotNote: isWeed ? "Pest & Weed · Weed" : "Pest & Weed · Pest",
      notes: `${entry.name} (${entry.scientificName}) — Organic: ${entry.organicControl} | Chemical: ${entry.chemicalControl}`,
    });
    setSavedEntryId(entry.id);
  };

  const selectEntry = (entry: PestWeedEntry) => {
    setIdentified(entry);
    setQuery(entry.name);
    setDetailedGuide(null);
    setGuideError(null);
    setSavedEntryId(null);
  };

  const searchOptions = useMemo(
    () =>
      PEST_WEED_LIBRARY.filter(
        (item) => filter === "All" || item.category === filter
      ).map((item) => ({
        value: item.id,
        label: item.name,
        subtitle: `${item.scientificName} · ${t("affected")} ${item.affectedCrops.join(", ")}`,
        badge: item.riskLevel,
      })),
    [filter, t]
  );

  const filtered = PEST_WEED_LIBRARY.filter((item) => {
    const matchCat = filter === "All" || item.category === filter;
    const matchQuery =
      !query.trim() ||
      item.name.toLowerCase().includes(query.toLowerCase()) ||
      item.scientificName.toLowerCase().includes(query.toLowerCase()) ||
      item.affectedCrops.some((c) =>
        c.toLowerCase().includes(query.toLowerCase())
      );
    return matchCat && matchQuery;
  });

  const handlePhotoUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadedPreview(URL.createObjectURL(file));
    setIdentifying(true);
    setDetailedGuide(null);
    setGuideError(null);

    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const language = (localStorage.getItem("agronomy_lang") || "en").slice(0, 2);
        const res = await fetch("/api/identify-pest", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-App-Language": language,
          },
          body: JSON.stringify({
            imageBase64: String(reader.result ?? ""),
            mimeType: file.type,
            language,
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as PestWeedEntry;
          setIdentified(data);
          setIdentifying(false);
          return;
        }
      } catch {
        // fallback below
      }
      setIdentified(PEST_WEED_LIBRARY[0]);
      setIdentifying(false);
    };
    reader.readAsDataURL(file);
  };

  const exampleEntry = identified ?? filtered[0] ?? PEST_WEED_LIBRARY[0];

  const handleLoadDetailedGuide = async () => {
    setGuideLoading(true);
    setGuideError(null);
    const buildLocalFallback = (): DetailedPestGuide => ({
      name: exampleEntry.name,
      scientificName: exampleEntry.scientificName,
      overview: `${exampleEntry.name} is a ${exampleEntry.riskLevel.toLowerCase()} ${exampleEntry.category.toLowerCase()} threat affecting ${exampleEntry.affectedCrops.join(", ")} in ${place.city}, ${place.state}. Early scouting and Integrated Pest Management (IPM) help limit yield loss while protecting beneficial insects.`,
      identificationSigns: [
        exampleEntry.symptoms,
        "Inspect the undersides of young leaves, inner whorls, and tender shoots early in the morning.",
        "Check field borders first, where infestations or weed patches typically start.",
        "Watch for sudden patchy yellowing, frass, honeydew, or vigorous competing weed growth.",
      ],
      economicThreshold:
        "Begin organic control immediately upon first sighting. Escalate to targeted, label-safe chemical treatment only if more than 10–15% of plants or leaf area show active damage.",
      preventionSteps: [
        "Rotate crops seasonally with non-host varieties to break pest and weed lifecycles.",
        "Remove crop residues, fallen debris, and bund weeds right after harvest.",
        "Install pheromone traps or yellow sticky traps along field edges for early alerts.",
        "Keep NPK fertilization balanced — excess nitrogen attracts soft-bodied pests.",
      ],
      organicProtocol: [
        exampleEntry.organicControl,
        "Encourage beneficial predators such as ladybirds, lacewings, and parasitoid wasps.",
        "Apply neem oil (5 ml/L with mild soap emulsifier) early morning or late evening every 7 days for 2–3 cycles.",
        "Use manual uprooting before flowering or thick straw mulching to suppress weed spread.",
      ],
      chemicalProtocol: [
        exampleEntry.chemicalControl,
        "Use only locally registered crop-protection products approved specifically for your crop.",
        "Rotate chemical modes of action between applications to avoid resistance buildup.",
        "Observe the mandatory pre-harvest interval (PHI) printed on the product label.",
      ],
      safetyNotes: [
        "Wear gloves, eye protection, a mask, and long sleeves while mixing or spraying.",
        "Avoid spraying during peak heat or flowering hours to protect honeybees and pollinators.",
        "Keep spray drift away from ponds, wells, livestock, and neighboring food crops.",
      ],
      monitoringSchedule:
        "Scout 20–25 random plants across the field every 3–4 days for two weeks after treatment to verify control.",
      isDemo: true,
    });

    try {
      const language = (localStorage.getItem("agronomy_lang") || "en").slice(0, 2);
      const res = await fetch("/api/pest-control-guide", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-App-Language": language,
        },
        body: JSON.stringify({
          name: exampleEntry.name,
          scientificName: exampleEntry.scientificName,
          category: exampleEntry.category,
          affectedCrops: exampleEntry.affectedCrops,
          symptoms: exampleEntry.symptoms,
          organicControl: exampleEntry.organicControl,
          chemicalControl: exampleEntry.chemicalControl,
          location: `${place.city}, ${place.state}`,
          language,
        }),
      });
      if (!res.ok) {
        setDetailedGuide(buildLocalFallback());
        setGuideError(
          res.status === 404
            ? "Live AI endpoint not loaded yet (HTTP 404) — restart `npm run server` for AI-tailored details. Showing structured offline IPM guide below."
            : `Live AI request failed (HTTP ${res.status}). Showing structured offline IPM guide below.`
        );
        return;
      }
      const data = (await res.json()) as DetailedPestGuide;
      setDetailedGuide(data);
    } catch {
      setDetailedGuide(buildLocalFallback());
      setGuideError(
        "Could not reach the backend API — make sure `npm run server` is running for live AI details. Showing structured offline IPM guide below."
      );
    } finally {
      setGuideLoading(false);
    }
  };

  return (
    <main className="mx-auto flex max-w-[1440px] flex-col gap-5 px-4 pt-5 xl:px-6">
      <div className="rounded-2xl border border-brand/10 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-sans text-[11px] font-bold tracking-[1.2px] text-muted uppercase">
              {t("eyebrow")}
            </p>
            <h1 className="font-bree text-3xl text-[#182820]">{t("title")}</h1>
          </div>

          <div className="flex gap-1.5 rounded-full bg-cream p-1 text-xs font-semibold">
            {(["All", "Insect Pests", "Weeds"] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setFilter(cat)}
                className={`cursor-pointer rounded-full px-3.5 py-1.5 transition ${
                  filter === cat
                    ? "bg-brand text-white"
                    : "text-muted hover:text-[#182820]"
                }`}
              >
                {cat === "All"
                  ? t("filterAll")
                  : cat === "Insect Pests"
                    ? t("filterPests")
                    : t("filterWeeds")}
              </button>
            ))}
          </div>
        </div>

        {/* Identify a pest or weed with Autocomplete */}
        <div className="mt-5 rounded-2xl border border-brand/10 bg-[#fafbf8] p-5">
          <h2 className="font-bree text-base text-[#182820]">
            {t("identifyTitle")}
          </h2>
          <div className="mt-3 flex flex-col gap-3 sm:flex-row">
            <AutocompleteInput
              value={query}
              onChange={setQuery}
              onSelect={(opt) => {
                const match = PEST_WEED_LIBRARY.find((p) => p.id === opt.value);
                if (match) selectEntry(match);
              }}
              options={searchOptions}
              maxResults={10}
              placeholder={t("searchPlaceholder")}
              className="flex-1"
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border border-brand/25 bg-white px-4 py-2.5 text-xs font-semibold text-brand transition hover:bg-mint-light"
            >
              <svg className="size-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
              </svg>
              {t("uploadPhoto")}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handlePhotoUpload}
              className="hidden"
            />
          </div>
        </div>

        {/* Identification Result Box */}
        <div className="mt-4 rounded-2xl border border-brand/10 bg-[#fafbf8] p-5">
          <p className="mb-3 font-bree text-base text-[#182820]">
            {t("resultTitle")}
          </p>
          <div className="flex flex-col items-start gap-4 rounded-xl border border-brand/10 bg-white p-4 sm:flex-row sm:items-center">
            <div className="flex h-20 w-28 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-cream text-[11px] font-semibold text-muted">
              {uploadedPreview ? (
                <img
                  src={uploadedPreview}
                  alt="Uploaded pest or weed"
                  className="size-full object-cover"
                />
              ) : (
                t("noPhoto")
              )}
            </div>
            <div>
              {identifying ? (
                <p className="text-sm font-semibold text-brand">
                  {t("identifying")}
                </p>
              ) : identified ? (
                <>
                  <p className="font-bree text-lg text-[#182820]">
                    {identified.name}{" "}
                    <span className="font-sans text-xs italic text-muted">
                      ({identified.scientificName})
                    </span>
                  </p>
                  <p className="mt-1 text-xs text-muted">{identified.symptoms}</p>
                </>
              ) : (
                <>
                  <p className="font-bree text-sm text-[#182820]">
                    {t("noResultYet")}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">{t("noResultHint")}</p>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Highlighted Dual Treatment Card + Detailed IPM Control Guide */}
        <div className="mt-5 rounded-2xl border border-brand/10 bg-[#fafbf8] p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[10px] font-bold tracking-[1.2px] text-muted uppercase">
                {t("sampleIdLabel")}
              </p>
              <h2 className="font-bree text-2xl text-[#182820]">
                {exampleEntry.name}{" "}
                <span className="font-sans text-sm italic text-muted">
                  ({exampleEntry.scientificName})
                </span>
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <SpeakButton
                text={`${exampleEntry.name}. ${exampleEntry.symptoms}. Organic control: ${exampleEntry.organicControl}. Chemical control: ${exampleEntry.chemicalControl}`}
              />
              <span
                className={`rounded-full px-3 py-1 text-xs font-bold ${
                  exampleEntry.riskLevel === "High Risk"
                    ? "bg-[#FBEBEB] text-[#9D242A]"
                    : "bg-[#FAEFE2] text-[#8a570c]"
                }`}
              >
                {exampleEntry.riskLevel} · {exampleEntry.regionStatus}
              </span>
            </div>
          </div>

          <p className="mb-4 text-sm text-muted">
            <span className="font-semibold text-[#182820]">
              {t("keySymptoms")}
            </span>{" "}
            {exampleEntry.symptoms} · {t("affected")}{" "}
            {exampleEntry.affectedCrops.join(", ")}
          </p>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-brand/15 bg-[#eef7ef] p-4">
              <p className="text-[10px] font-bold tracking-wider text-brand uppercase">
                {t("recommendedFirst")}
              </p>
              <h3 className="font-bree text-base text-brand-dark">
                {t("organicControl")}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#182820]">
                {exampleEntry.organicControl}
              </p>
            </div>

            <div className="rounded-xl border border-[#e6c47e] bg-[#fdf5e8] p-4">
              <p className="text-[10px] font-bold tracking-wider text-[#9c610e] uppercase">
                {t("ifExceeded")}
              </p>
              <h3 className="font-bree text-base text-[#7c4d09]">
                {t("chemicalControl")}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#182820]">
                {exampleEntry.chemicalControl}
              </p>
            </div>
          </div>

          {/* Detailed Control Guide Trigger */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand/15 bg-white px-4 py-3">
            <div>
              <p className="text-xs font-bold text-[#182820]">
                {t("guideTriggerTitle", { name: exampleEntry.name })}
              </p>
              <p className="text-[11px] text-muted">
                {t("guideTriggerDesc")}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleSavePestToLog(exampleEntry)}
                className="shrink-0 cursor-pointer rounded-xl border border-brand/25 bg-white px-4 py-2 text-xs font-bold text-brand transition hover:bg-mint-light"
              >
                {savedEntryId === exampleEntry.id ? t("savedToLog") : t("saveToLog")}
              </button>
              {savedEntryId === exampleEntry.id && (
                <Link
                  to="/farmLog"
                  className="inline-flex shrink-0 items-center rounded-xl bg-mint-light px-3.5 py-2 text-xs font-bold text-brand transition hover:bg-mint"
                >
                  {t("viewInFarmLog")}
                </Link>
              )}
              <button
                type="button"
                disabled={guideLoading}
                onClick={() => void handleLoadDetailedGuide()}
                className="shrink-0 cursor-pointer rounded-xl bg-brand px-4 py-2 text-xs font-bold text-white transition hover:bg-brand-dark disabled:opacity-60"
              >
                {guideLoading
                  ? t("guideGenerating")
                  : detailedGuide
                    ? t("guideRegenerate")
                    : t("guideGetBtn")}
              </button>
            </div>
          </div>

          {guideError && (
            <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700">
              {guideError}
            </div>
          )}

          {/* Expanded Detailed Integrated Pest Management Guide */}
          {detailedGuide && !guideLoading && (
            <div className="mt-4 space-y-3 rounded-2xl border border-brand/20 bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-[10px] font-bold tracking-[1.2px] text-brand uppercase">
                    {t("guideEyebrow", { city: place.city, state: place.state })}
                  </p>
                  <h3 className="font-bree text-xl text-[#182820]">
                    {detailedGuide.name}{" "}
                    <span className="font-sans text-xs italic text-muted">
                      ({detailedGuide.scientificName})
                    </span>
                  </h3>
                </div>
                <SpeakButton
                  text={`${detailedGuide.name}. ${detailedGuide.overview} ${t("guideThresholdLabel")} ${detailedGuide.economicThreshold}. ${t("guideOrganicTitle")}: ${detailedGuide.organicProtocol.join(". ")}`}
                />
              </div>

              <p className="text-xs leading-relaxed text-[#182820]">
                {detailedGuide.overview}
              </p>

              <div className="rounded-xl border-l-4 border-brand bg-mint-light/70 px-3.5 py-2.5 text-xs text-[#182820]">
                <strong className="text-brand-dark">{t("guideThresholdLabel")}</strong>{" "}
                {detailedGuide.economicThreshold}
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="rounded-xl border border-brand/10 bg-[#fafbf8] p-3.5">
                  <p className="text-[11px] font-bold tracking-wide text-brand uppercase">
                    {t("guideScoutingTitle")}
                  </p>
                  <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-[#182820]">
                    {detailedGuide.identificationSigns.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl border border-brand/10 bg-[#fafbf8] p-3.5">
                  <p className="text-[11px] font-bold tracking-wide text-brand uppercase">
                    {t("guidePreventionTitle")}
                  </p>
                  <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-[#182820]">
                    {detailedGuide.preventionSteps.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="rounded-xl border border-brand/15 bg-[#eef7ef] p-3.5">
                  <p className="text-[11px] font-bold tracking-wide text-brand uppercase">
                    {t("guideOrganicTitle")}
                  </p>
                  <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-xs text-[#182820]">
                    {detailedGuide.organicProtocol.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ol>
                </div>

                <div className="rounded-xl border border-[#e6c47e] bg-[#fdf5e8] p-3.5">
                  <p className="text-[11px] font-bold tracking-wide text-[#9c610e] uppercase">
                    {t("guideChemicalTitle")}
                  </p>
                  <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-xs text-[#182820]">
                    {detailedGuide.chemicalProtocol.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ol>
                </div>
              </div>

              <div className="rounded-xl border border-[#e6c47e]/70 bg-[#fffbf2] p-3.5">
                <p className="text-[11px] font-bold tracking-wide text-[#7c4d09] uppercase">
                  {t("guideSafetyTitle")}
                </p>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-[#182820]">
                  {detailedGuide.safetyNotes.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
                <p className="mt-2 text-xs font-semibold text-brand-dark">
                  {t("guideFollowUpLabel")} {detailedGuide.monitoringSchedule}
                </p>
              </div>

              {/* Prompt user if they want to read more -> Printable PDF Guide */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand/20 bg-mint-light/60 px-4 py-3">
                <div>
                  <p className="text-xs font-bold text-[#182820]">
                    {t("guidePdfTitle")}
                  </p>
                  <p className="text-[11px] text-muted">
                    {t("guidePdfDesc", { name: detailedGuide.name })}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    openPestGuidePdf(
                      detailedGuide,
                      exampleEntry,
                      `${place.city}, ${place.state}`
                    )
                  }
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-brand px-4 py-2 text-xs font-bold text-white transition hover:bg-brand-dark"
                >
                  <svg className="size-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  {t("guidePdfBtn")}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Library Grid */}
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => selectEntry(item)}
              className={`cursor-pointer rounded-xl border p-4 text-left transition ${
                identified?.id === item.id
                  ? "border-brand bg-mint-light"
                  : "border-brand/10 bg-white hover:border-brand/30"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold text-muted uppercase">
                  {item.category === "Insect Pests"
                    ? t("filterPests")
                    : t("filterWeeds")}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    item.riskLevel === "High Risk"
                      ? "bg-[#FBEBEB] text-[#9D242A]"
                      : "bg-[#FAEFE2] text-[#8a570c]"
                  }`}
                >
                  {item.riskLevel}
                </span>
              </div>
              <h3 className="mt-1 font-bree text-base text-[#182820]">
                {item.name}
              </h3>
              <p className="text-xs italic text-muted">{item.scientificName}</p>
            </button>
          ))}
        </div>

        <div className="mt-5 rounded-xl border border-brand/15 bg-mint-light p-4">
          <p className="font-bree text-sm text-brand-dark">
            {t("advisoryTitle")}
          </p>
          <p className="mt-0.5 text-xs text-[#182820]">{t("advisoryBody")}</p>
        </div>
      </div>
    </main>
  );
}

export default PestAndWeedPage;
