import { useState, useMemo, useEffect, useCallback } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { CROP_DATABASE, findCropProfile, type CropSuitabilityProfile } from "../../data/agriData";
import { useLocationContext } from "../../context/LocationContext";
import { useFarmLog } from "../../context/FarmLogContext";
import AutocompleteInput from "../common/AutocompleteInput";
import SpeakButton from "../common/SpeakButton";
import { useAutoTranslateAi } from "../../hooks/useAutoTranslateAi";

type IrrigationSlot = {
  id: string;
  day: string;
  status: "Scheduled" | "Paused";
  durationTime: string;
  note: string;
  isCustom?: boolean;
};

type CultivationMilestone = {
  activity: "Fertilizing" | "Weeding" | "Spraying";
  title: string;
  dayOffset: number;
  date: string;
  note: string;
};

type AiIrrigationAdvice = {
  whenToWater: string;
  howToWater: string;
  dailyMinutes: number;
  tips: string[];
  idealSowingDate: string;
  idealHarvestDate: string;
  durationDays: number;
  seasonNote: string;
  weeklyPlan: Array<{
    day: string;
    status: "Scheduled" | "Paused";
    durationTime: string;
    note: string;
  }>;
  cultivationMilestones?: CultivationMilestone[];
  isDemo?: boolean;
};

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatReadableDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

const INITIAL_SLOTS: IrrigationSlot[] = [
  {
    id: "slot-1",
    day: "Mon (Today)",
    status: "Paused",
    durationTime: "—",
    note: "Recent rain factored in",
  },
  {
    id: "slot-2",
    day: "Tue",
    status: "Scheduled",
    durationTime: "35 mins · 6:00 AM",
    note: "Drip cycle recommended",
  },
  {
    id: "slot-3",
    day: "Wed",
    status: "Paused",
    durationTime: "—",
    note: "Expected shower (2.4 mm)",
  },
  {
    id: "slot-4",
    day: "Thu",
    status: "Scheduled",
    durationTime: "40 mins · 6:00 AM",
    note: "Heat peak compensation",
  },
  {
    id: "slot-5",
    day: "Fri",
    status: "Scheduled",
    durationTime: "30 mins · 6:30 AM",
    note: "Maintain root-zone moisture",
  },
];

function SmartIrrigationPage() {
  const { t } = useTranslation("smartIrrigation");
  const [searchParams] = useSearchParams();
  const { place, weather } = useLocationContext();
  const { addEntries } = useFarmLog();

  const [autoMode, setAutoMode] = useState(true);
  const [searchCrop, setSearchCrop] = useState("Paddy (Rice)");
  const [selectedCrop, setSelectedCrop] = useState<CropSuitabilityProfile>(CROP_DATABASE[0]);
  const [tab, setTab] = useState<"auto" | "custom">("auto");
  const [slots, setSlots] = useState<IrrigationSlot[]>(INITIAL_SLOTS);
  const [showModal, setShowModal] = useState(false);

  // AI Irrigation Advisory state
  const [aiAdvice, setAiAdvice] = useState<AiIrrigationAdvice | null>(null);
  useAutoTranslateAi(aiAdvice, setAiAdvice);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [calendarAdded, setCalendarAdded] = useState(false);

  const [newDay, setNewDay] = useState("Sat");
  const [newTime, setNewTime] = useState("30 mins · 6:00 AM");
  const [newNote, setNewNote] = useState("Custom top-up watering");

  const cropOptions = useMemo(
    () =>
      CROP_DATABASE.map((c) => ({
        value: c.name,
        label: c.displayName,
        subtitle: `${c.season} · ${c.dailyWaterMm} mm/day · ${c.aliases.join(", ")}`,
        badge: c.category,
      })),
    []
  );

  const moisturePct = weather.soilMoisturePercent ?? 68;
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (moisturePct / 100) * circumference;

  const fetchAiAdvice = useCallback(
    async (match: CropSuitabilityProfile) => {
      setAiLoading(true);
      setAiError(null);
      setCalendarAdded(false);
      try {
        const language = (localStorage.getItem("agronomy_lang") || "en").slice(0, 2);
        const res = await fetch("/api/irrigation-advice", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-App-Language": language,
          },
          body: JSON.stringify({
            crop: match.name,
            location: `${place.city}, ${place.state}`,
            season: match.season,
            temperature: weather.temperature,
            humidity: weather.humidity,
            soilMoisturePercent: weather.soilMoisturePercent,
            dailyWaterMm: match.dailyWaterMm,
            irrigationMethod: match.irrigationMethod,
            today: toIsoDate(new Date()),
            language,
          }),
        });
        if (!res.ok) {
          throw new Error("Could not fetch AI irrigation advice.");
        }
        const data = (await res.json()) as AiIrrigationAdvice;
        setAiAdvice(data);
        if (Array.isArray(data.weeklyPlan) && data.weeklyPlan.length > 0) {
          setSlots(
            data.weeklyPlan.map((p, i) => ({
              id: `ai-${i}-${Date.now()}`,
              day: p.day,
              status: p.status,
              durationTime: p.durationTime,
              note: p.note,
            }))
          );
        }
      } catch (err) {
        setAiError(err instanceof Error ? err.message : "AI irrigation advice failed.");
      } finally {
        setAiLoading(false);
      }
    },
    [place.city, place.state, weather.humidity, weather.soilMoisturePercent, weather.temperature]
  );

  const generatePlanFor = useCallback(
    (cropName: string, runAi = true) => {
      const match = findCropProfile(cropName);
      setSelectedCrop(match);
      setSearchCrop(match.displayName);

      const rainDays = weather.forecast.map((d, i) => ({
        id: `gen-${i}-${Date.now()}`,
        day: d.dayName,
        status:
          autoMode && d.rainChance >= 50
            ? ("Paused" as const)
            : ("Scheduled" as const),
        durationTime:
          autoMode && d.rainChance >= 50
            ? "—"
            : `${Math.round(match.dailyWaterMm * 6)} mins · 6:00 AM`,
        note:
          autoMode && d.rainChance >= 50
            ? `Expected rain (${d.rainSum} mm)`
            : d.tempMax >= 38
              ? "Heat peak compensation"
              : `${match.irrigationMethod} cycle`,
      }));
      setSlots(rainDays);

      if (runAi) {
        void fetchAiAdvice(match);
      }
    },
    [autoMode, fetchAiAdvice, weather.forecast]
  );

  // Auto-load crop & run AI advice when arriving via ?crop=... from Crop Advisor
  useEffect(() => {
    const paramCrop = searchParams.get("crop");
    const auto = searchParams.get("auto");
    if (paramCrop) {
      generatePlanFor(paramCrop, auto !== "0");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const handleAddScheduleToCalendar = () => {
    if (!aiAdvice) return;
    const cropLabel = selectedCrop.name;

    // Ensure sowing date is valid and harvest is strictly after sowing
    const todayIso = toIsoDate(new Date());
    const sowingIso =
      /^\d{4}-\d{2}-\d{2}$/.test(aiAdvice.idealSowingDate) &&
      aiAdvice.idealSowingDate >= todayIso
        ? aiAdvice.idealSowingDate
        : todayIso;
    const sowingDate = new Date(`${sowingIso}T00:00:00`);
    const safeDuration = Math.max(30, aiAdvice.durationDays || 110);
    const fallbackHarvestDate = new Date(sowingDate);
    fallbackHarvestDate.setDate(fallbackHarvestDate.getDate() + safeDuration);
    const harvestIso =
      /^\d{4}-\d{2}-\d{2}$/.test(aiAdvice.idealHarvestDate) &&
      aiAdvice.idealHarvestDate > sowingIso
        ? aiAdvice.idealHarvestDate
        : toIsoDate(fallbackHarvestDate);
    const harvestDate = new Date(`${harvestIso}T00:00:00`);
    const totalCycleDays = Math.max(
      30,
      Math.round((harvestDate.getTime() - sowingDate.getTime()) / (1000 * 60 * 60 * 24))
    );

    // Stop irrigation before harvest so the crop matures/dries properly
    const cutoffDaysBeforeHarvest =
      totalCycleDays >= 120 ? 14 : totalCycleDays >= 75 ? 10 : 7;
    const cutoffDate = new Date(harvestDate);
    cutoffDate.setDate(cutoffDate.getDate() - cutoffDaysBeforeHarvest);
    const cutoffIso = toIsoDate(cutoffDate);

    // Determine consistent irrigation cadence from crop water demand (in days)
    const waterMm = selectedCrop.dailyWaterMm || 5;
    const intervalDays =
      waterMm >= 7 ? 2 : waterMm >= 5 ? 3 : waterMm >= 3.5 ? 5 : 7;

    const scheduledTemplates = slots.filter((s) => s.status === "Scheduled");
    const defaultDuration = `${aiAdvice.dailyMinutes || Math.round(waterMm * 6)} mins · 6:00 AM`;

    const entriesToAdd: Array<{
      crop: string;
      activity: "Sowing" | "Irrigation" | "Fertilizing" | "Weeding" | "Spraying" | "Harvesting";
      date: string;
      plotNote: string;
      notes: string;
    }> = [];

    // 1. Ideal sowing day
    entriesToAdd.push({
      crop: cropLabel,
      activity: "Sowing",
      date: sowingIso,
      plotNote: `${place.city}, ${place.state}`,
      notes: aiAdvice.seasonNote || `Ideal sowing day for ${selectedCrop.displayName}.`,
    });

    // 2. Consistent irrigation reminders across the entire growing cycle up to cutoff date
    const irrigationDates: string[] = [];
    for (let dayOffset = 0; dayOffset <= totalCycleDays; dayOffset += intervalDays) {
      const d = new Date(sowingDate);
      d.setDate(d.getDate() + dayOffset);
      const irrIso = toIsoDate(d);
      if (irrIso >= sowingIso && irrIso <= cutoffIso && irrIso < harvestIso) {
        irrigationDates.push(irrIso);
      }
    }

    irrigationDates.forEach((irrIso, idx) => {
      const template =
        scheduledTemplates.length > 0
          ? scheduledTemplates[idx % scheduledTemplates.length]
          : null;
      const isFinal = idx === irrigationDates.length - 1;
      entriesToAdd.push({
        crop: cropLabel,
        activity: "Irrigation",
        date: irrIso,
        plotNote: `${place.city}, ${place.state}`,
        notes: isFinal
          ? `${template?.durationTime || defaultDuration} · Final irrigation before maturity phase (pause watering ${cutoffDaysBeforeHarvest} days before harvest)`
          : `${template?.durationTime || defaultDuration} · ${template?.note || `${selectedCrop.irrigationMethod} cycle (every ${intervalDays} days)`}`,
      });
    });

    // 3. Key non-irrigation cultivation milestones (fertilizing, weeding, spraying)
    (aiAdvice.cultivationMilestones ?? []).forEach((m) => {
      const candidate =
        /^\d{4}-\d{2}-\d{2}$/.test(m.date) &&
        m.date >= sowingIso &&
        m.date < harvestIso
          ? m.date
          : (() => {
              const d = new Date(sowingDate);
              const safeOffset = Math.max(
                0,
                Math.min(totalCycleDays - 1, m.dayOffset || 0)
              );
              d.setDate(d.getDate() + safeOffset);
              return toIsoDate(d);
            })();
      if (candidate >= sowingIso && candidate < harvestIso) {
        entriesToAdd.push({
          crop: cropLabel,
          activity: m.activity,
          date: candidate,
          plotNote: `${place.city}, ${place.state}`,
          notes: m.note ? `${m.title} — ${m.note}` : m.title,
        });
      }
    });

    // 4. Ideal harvesting day
    entriesToAdd.push({
      crop: cropLabel,
      activity: "Harvesting",
      date: harvestIso,
      plotNote: `${place.city}, ${place.state}`,
      notes: `Estimated ${totalCycleDays}-day cycle harvest window for ${selectedCrop.displayName}.`,
    });

    addEntries(entriesToAdd);
    setCalendarAdded(true);
  };

  const toggleSlotStatus = (id: string) => {
    setSlots((prev) =>
      prev.map((s) =>
        s.id === id
          ? {
              ...s,
              status: s.status === "Scheduled" ? "Paused" : "Scheduled",
              durationTime:
                s.status === "Scheduled" ? "—" : "35 mins · 6:00 AM",
            }
          : s
      )
    );
  };

  const handleAddSlot = () => {
    setSlots((prev) => [
      ...prev,
      {
        id: `custom-${Date.now()}`,
        day: newDay,
        status: "Scheduled",
        durationTime: newTime,
        note: newNote,
        isCustom: true,
      },
    ]);
    setTab("custom");
    setShowModal(false);
  };

  const visibleSlots =
    tab === "custom" ? slots.filter((s) => s.isCustom) : slots;

  return (
    <main className="mx-auto flex max-w-[1440px] flex-col gap-5 px-4 pt-5 xl:px-6">
      <div className="rounded-2xl border border-brand/10 bg-white p-6 shadow-xs">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-sans text-[11px] font-bold tracking-[1.2px] text-muted uppercase">
              {t("eyebrow")}
            </p>
            <h1 className="font-bree text-3xl text-[#182820]">{t("title")}</h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setAutoMode((a) => !a)}
              className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
                autoMode
                  ? "border-brand bg-mint text-brand"
                  : "border-gray-300 bg-gray-100 text-gray-600"
              }`}
            >
              {t("autoMode")} · {autoMode ? t("on") : t("off")}
            </button>
            <span className="rounded-full border border-brand/15 bg-cream px-3.5 py-1.5 text-xs font-semibold text-brand-dark">
              {t("manualPump", { meters: place.nearestPumpMeters })}
            </span>
          </div>
        </div>

        {/* Crop Autocomplete Bar */}
        <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-brand/10 bg-[#fafbf8] p-3 sm:flex-row sm:items-center">
          <AutocompleteInput
            value={searchCrop}
            onChange={setSearchCrop}
            onSelect={(opt) => generatePlanFor(opt.value, true)}
            options={cropOptions}
            allowCustom
            maxResults={10}
            placeholder={t("cropPlaceholder")}
            className="flex-1"
          />
          <div className="flex items-center gap-2">
            <span className="rounded-xl border border-brand/15 bg-white px-3 py-2 text-xs font-semibold text-muted">
              {place.city}, {place.state} · {weather.temperature ?? 31}°C
            </span>
            <button
              type="button"
              onClick={() => generatePlanFor(searchCrop, true)}
              disabled={aiLoading}
              className="cursor-pointer rounded-xl bg-brand px-4 py-2 text-xs font-semibold text-white transition hover:bg-brand-dark disabled:opacity-60"
            >
              {aiLoading ? t("aiLoadingBtn") : t("generatePlan")}
            </button>
          </div>
        </div>

        {/* AI Irrigation Advisory & Calendar Sync */}
        <div className="mt-5 rounded-2xl border border-brand/15 bg-mint-light/55 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold tracking-[1px] text-brand uppercase">
                {t("aiEyebrow", { crop: selectedCrop.displayName })}
              </p>
              <h2 className="font-bree text-xl text-[#182820]">
                {t("aiTitle")}
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {!aiAdvice && !aiLoading && (
                <button
                  type="button"
                  onClick={() => void fetchAiAdvice(selectedCrop)}
                  className="cursor-pointer rounded-xl bg-brand px-4 py-2 text-xs font-semibold text-white transition hover:bg-brand-dark"
                >
                  {t("getAiAdviceBtn")}
                </button>
              )}
              {aiAdvice && (
                <>
                  <SpeakButton
                    text={`${selectedCrop.displayName}. ${aiAdvice.whenToWater} ${aiAdvice.howToWater} ${aiAdvice.tips.join(" ")}`}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const win = window.open("", "_blank", "width=820,height=900");
                      if (!win) return;
                      const milestonesHtml = (aiAdvice.cultivationMilestones ?? [])
                        .map(
                          (m) =>
                            `<tr><td><b>${m.activity}</b></td><td>${formatReadableDate(m.date)} (Day ${m.dayOffset})</td><td>${m.title} — ${m.note}</td></tr>`
                        )
                        .join("");
                      win.document.write(`<!doctype html><html><head><title>Agronomy Farm Plan — ${selectedCrop.displayName}</title>
<style>body{font-family:system-ui,sans-serif;max-width:740px;margin:28px auto;color:#182820;line-height:1.5}
h1{color:#1b4d2e;margin-bottom:4px}h2{font-size:15px;color:#1b4d2e;border-bottom:1px solid #dceadf;padding-bottom:4px;margin-top:22px}
.meta{color:#555;font-size:13px;margin-bottom:18px}.grid{display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px;margin:12px 0}
.box{background:#f4f7f2;border-radius:8px;padding:10px 12px}.box small{display:block;color:#555;font-size:11px;text-transform:uppercase}
table{width:100%;border-collapse:collapse;font-size:13px;margin-top:8px}td,th{border:1px solid #dceadf;padding:7px 9px;text-align:left}
th{background:#e3f3e8}@media print{button{display:none}}</style></head><body>
<h1>Agronomy Farm Plan: ${selectedCrop.displayName}</h1>
<div class="meta">Location: ${place.city}, ${place.state} · Season: ${selectedCrop.season} · Generated ${new Date().toLocaleDateString("en-IN")}</div>
<div class="grid">
  <div class="box"><small>Ideal Sowing Day</small><b>${formatReadableDate(aiAdvice.idealSowingDate)}</b></div>
  <div class="box"><small>Ideal Harvest Day</small><b>${formatReadableDate(aiAdvice.idealHarvestDate)}</b></div>
  <div class="box"><small>Crop Cycle</small><b>~${aiAdvice.durationDays} days</b></div>
</div>
<h2>Irrigation Plan (Primary Focus)</h2>
<p><b>When to Water:</b> ${aiAdvice.whenToWater}</p>
<p><b>How to Water:</b> ${aiAdvice.howToWater}</p>
<ul>${aiAdvice.tips.map((tip) => `<li>${tip}</li>`).join("")}</ul>
${milestonesHtml ? `<h2>Other Cultivation Milestones</h2><table><tr><th>Activity</th><th>Date</th><th>Action</th></tr>${milestonesHtml}</table>` : ""}
<p style="margin-top:24px;font-size:11px;color:#666"><i>Note: Generated by Agronomy AI. Adjust watering based on live field soil moisture and local rainfall.</i></p>
<button onclick="window.print()" style="margin-top:12px;padding:8px 16px;background:#1b4d2e;color:#fff;border:0;border-radius:6px;cursor:pointer">Print / Save as PDF</button>
</body></html>`);
                      win.document.close();
                    }}
                    className="cursor-pointer rounded-xl border border-brand/20 bg-white px-3 py-1.5 text-xs font-semibold text-brand transition hover:bg-mint-light"
                  >
                    {t("exportPlan")}
                  </button>
                  <button
                    type="button"
                    onClick={handleAddScheduleToCalendar}
                    disabled={calendarAdded}
                    className={`cursor-pointer rounded-xl px-4 py-2 text-xs font-semibold transition ${
                      calendarAdded
                        ? "border border-brand/30 bg-white text-brand"
                        : "bg-brand text-white hover:bg-brand-dark"
                    }`}
                  >
                    {calendarAdded ? t("addedToCalendar") : t("addToCalendarBtn")}
                  </button>
                </>
              )}
              {calendarAdded && (
                <Link
                  to="/calendar"
                  className="rounded-xl border border-brand/20 bg-white px-3.5 py-2 text-xs font-semibold text-brand hover:bg-mint"
                >
                  {t("openCalendar")} →
                </Link>
              )}
            </div>
          </div>

          {aiLoading && (
            <div className="mt-3 flex items-center gap-2 rounded-xl bg-white px-4 py-3 text-xs font-semibold text-brand">
              <span className="inline-block size-3.5 animate-spin rounded-full border-2 border-brand/30 border-t-brand" />
              {t("aiLoadingMsg", { crop: selectedCrop.displayName })}
            </div>
          )}

          {aiError && (
            <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
              {aiError}
            </div>
          )}

          {aiAdvice && !aiLoading && (
            <div className="mt-4 space-y-3">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="rounded-xl border border-brand/10 bg-white p-3.5">
                  <p className="text-[11px] font-bold tracking-wide text-brand uppercase">
                    {t("whenToWater")}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#182820]">
                    {aiAdvice.whenToWater}
                  </p>
                </div>
                <div className="rounded-xl border border-brand/10 bg-white p-3.5">
                  <p className="text-[11px] font-bold tracking-wide text-brand uppercase">
                    {t("howToWater")}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#182820]">
                    {aiAdvice.howToWater}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-brand/10 bg-white p-3">
                  <p className="text-[10px] font-bold tracking-wide text-muted uppercase">
                    {t("idealSowing")}
                  </p>
                  <p className="mt-0.5 font-bree text-base text-brand-dark">
                    {formatReadableDate(aiAdvice.idealSowingDate)}
                  </p>
                </div>
                <div className="rounded-xl border border-brand/10 bg-white p-3">
                  <p className="text-[10px] font-bold tracking-wide text-muted uppercase">
                    {t("idealHarvest")}
                  </p>
                  <p className="mt-0.5 font-bree text-base text-brand-dark">
                    {formatReadableDate(aiAdvice.idealHarvestDate)}
                  </p>
                </div>
                <div className="rounded-xl border border-brand/10 bg-white p-3">
                  <p className="text-[10px] font-bold tracking-wide text-muted uppercase">
                    {t("cycleLength")}
                  </p>
                  <p className="mt-0.5 font-bree text-base text-[#182820]">
                    ~{aiAdvice.durationDays} {t("daysUnit")}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-brand/10 bg-white p-3.5">
                <p className="text-[11px] font-bold tracking-wide text-brand uppercase">
                  {t("tipsTitle")}
                </p>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs leading-relaxed text-[#182820]">
                  {aiAdvice.tips.map((tip, i) => (
                    <li key={i}>{tip}</li>
                  ))}
                </ul>
                <p className="mt-2 text-[11px] text-muted">{aiAdvice.seasonNote}</p>
              </div>

              {aiAdvice.cultivationMilestones && aiAdvice.cultivationMilestones.length > 0 && (
                <div className="rounded-xl border border-brand/10 bg-white p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[11px] font-bold tracking-wide text-brand uppercase">
                      {t("milestonesTitle")}
                    </p>
                    <span className="text-[10px] font-semibold text-muted">
                      {t("milestonesSubtitle")}
                    </span>
                  </div>
                  <div className="mt-2.5 grid grid-cols-1 gap-2 md:grid-cols-2">
                    {aiAdvice.cultivationMilestones.map((m, idx) => (
                      <div
                        key={`${m.activity}-${m.date}-${idx}`}
                        className="rounded-lg border border-brand/10 bg-[#fafbf8] p-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              m.activity === "Fertilizing"
                                ? "bg-amber-100 text-amber-800"
                                : m.activity === "Weeding"
                                  ? "bg-emerald-100 text-emerald-800"
                                  : "bg-sky-100 text-sky-800"
                            }`}
                          >
                            {m.activity}
                          </span>
                          <span className="text-[11px] font-semibold text-[#182820]">
                            {formatReadableDate(m.date)} · Day {m.dayOffset}
                          </span>
                        </div>
                        <p className="mt-1 text-xs font-bold text-[#182820]">
                          {m.title}
                        </p>
                        {m.note && (
                          <p className="mt-0.5 text-[11px] leading-snug text-muted">
                            {m.note}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* 3 KPI Cards */}
        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="flex items-center justify-between rounded-2xl border border-brand/10 bg-[#fafbf8] p-5">
            <div>
              <p className="text-xs font-semibold text-muted">
                {t("moistureGauge")}
              </p>
              <p className="mt-1 font-bree text-3xl text-[#182820]">
                {moisturePct}%
              </p>
              <p className="text-[11px] font-bold tracking-wider text-brand uppercase">
                {moisturePct < 20
                  ? t("dry")
                  : moisturePct <= 75
                    ? t("optimal")
                    : t("wet")}
              </p>
            </div>
            <svg className="size-16 -rotate-90" viewBox="0 0 64 64">
              <circle
                cx="32"
                cy="32"
                r={radius}
                fill="none"
                stroke="#dceadf"
                strokeWidth="7"
              />
              <circle
                cx="32"
                cy="32"
                r={radius}
                fill="none"
                stroke="#1b4d2e"
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
              />
            </svg>
          </div>

          <div className="rounded-2xl border border-brand/10 bg-[#fafbf8] p-5">
            <p className="text-xs font-semibold text-muted">
              {t("dailyWaterNeed")}
            </p>
            <p className="mt-1 font-bree text-3xl text-[#182820]">
              {selectedCrop.dailyWaterMm} mm / day
            </p>
            <p className="mt-1 text-xs text-muted">{t("waterHint")}</p>
          </div>

          <div className="rounded-2xl border border-brand/10 bg-[#fafbf8] p-5">
            <p className="text-xs font-semibold text-muted">
              {t("irrigationMethod")}
            </p>
            <p className="mt-1 font-bree text-2xl text-[#182820]">
              {selectedCrop.irrigationMethod}
            </p>
            <p className="mt-1 text-xs font-semibold text-brand">
              {selectedCrop.waterSavedNote}
            </p>
          </div>
        </div>

        {/* Weekly Watering Schedule */}
        <div className="mt-6 rounded-2xl border border-brand/10 bg-[#fafbf8] p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-bree text-lg text-[#182820]">
              {t("weeklyTitle", { crop: selectedCrop.displayName })}
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex rounded-full border border-brand/15 bg-white p-0.5 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setTab("auto")}
                  className={`cursor-pointer rounded-full px-3 py-1 transition ${
                    tab === "auto"
                      ? "bg-mint text-brand"
                      : "text-muted hover:text-[#182820]"
                  }`}
                >
                  {t("autoTab")}
                </button>
                <button
                  type="button"
                  onClick={() => setTab("custom")}
                  className={`cursor-pointer rounded-full px-3 py-1 transition ${
                    tab === "custom"
                      ? "bg-mint text-brand"
                      : "text-muted hover:text-[#182820]"
                  }`}
                >
                  {t("customTab")}
                </button>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(true)}
                className="cursor-pointer rounded-full bg-brand px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-brand-dark"
              >
                {t("addSlotBtn")}
              </button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-brand/10 bg-white">
            <table className="w-full min-w-[540px] text-left text-sm">
              <thead className="border-b border-brand/10 bg-cream/60 text-xs font-bold text-muted">
                <tr>
                  <th className="px-4 py-3">{t("colDay")}</th>
                  <th className="px-4 py-3">{t("colStatus")}</th>
                  <th className="px-4 py-3">{t("colDuration")}</th>
                  <th className="px-4 py-3">{t("colNote")}</th>
                  <th className="px-4 py-3 text-right">{t("colAction")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand/10">
                {visibleSlots.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-6 text-center text-xs text-muted"
                    >
                      {t("noCustomSlots")}
                    </td>
                  </tr>
                ) : (
                  visibleSlots.map((slot) => (
                    <tr key={slot.id} className="hover:bg-mint-light/40">
                      <td className="px-4 py-3 font-semibold text-[#182820]">
                        {slot.day}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                            slot.status === "Scheduled"
                              ? "bg-[#e3f3e8] text-brand"
                              : "bg-[#FAEFE2] text-[#8a570c]"
                          }`}
                        >
                          {slot.status === "Scheduled"
                            ? t("scheduled")
                            : t("paused")}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs font-medium text-[#182820]">
                        {slot.durationTime}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted">
                        {slot.note}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => toggleSlotStatus(slot.id)}
                          className="cursor-pointer rounded-lg border border-brand/20 px-2.5 py-1 text-xs font-semibold text-brand hover:bg-mint-light"
                        >
                          {slot.status === "Scheduled"
                            ? t("pause")
                            : t("schedule")}
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Add Custom Slot Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="font-bree text-xl text-[#182820]">
              {t("modalTitle")}
            </h3>
            <div className="mt-4 space-y-3">
              <div>
                <label className="text-xs font-semibold text-muted">
                  {t("colDay")}
                </label>
                <input
                  value={newDay}
                  onChange={(e) => setNewDay(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-brand/20 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-muted">
                  {t("colDuration")}
                </label>
                <input
                  value={newTime}
                  onChange={(e) => setNewTime(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-brand/20 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-muted">
                  {t("colNote")}
                </label>
                <input
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-brand/20 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="cursor-pointer rounded-xl border border-brand/20 px-4 py-2 text-xs font-semibold text-muted"
              >
                {t("cancel")}
              </button>
              <button
                type="button"
                onClick={handleAddSlot}
                className="cursor-pointer rounded-xl bg-brand px-4 py-2 text-xs font-semibold text-white hover:bg-brand-dark"
              >
                {t("saveSlot")}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

export default SmartIrrigationPage;
