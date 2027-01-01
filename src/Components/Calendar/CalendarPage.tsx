import { useState, useMemo, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { useFarmLog } from "../../context/FarmLogContext";
import { useLocationContext } from "../../context/LocationContext";
import {
  ACTIVITY_COLORS,
  CROP_DATABASE,
  type ActivityType,
} from "../../data/agriData";
import AutocompleteInput from "../common/AutocompleteInput";

const ACTIVITY_TYPES: ActivityType[] = [
  "Sowing",
  "Harvesting",
  "Irrigation",
  "Fertilizing",
  "Spraying",
  "Weeding",
];

function CalendarPage() {
  const { t, i18n } = useTranslation("calendar");
  const { place, weather } = useLocationContext();
  const {
    entries,
    trackedCrops,
    allCrops,
    addEntry,
    toggleEntryStatus,
    deleteEntry,
    toggleTrackedCrop,
    addCustomCrop,
    loadSampleCycle,
    resetDemo,
  } = useFarmLog();

  // Weather-triggered rain-skip detector for scheduled irrigation entries
  const rainyIrrigationMatches = useMemo(() => {
    const rainyDates = new Set<string>();
    (weather.forecast ?? []).forEach((d, idx) => {
      if (d.rainChance >= 50 || d.rainSum >= 5) {
        const dt = new Date();
        dt.setDate(dt.getDate() + idx);
        const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(
          2,
          "0"
        )}-${String(dt.getDate()).padStart(2, "0")}`;
        rainyDates.add(iso);
      }
    });
    return entries.filter(
      (e) =>
        e.activity === "Irrigation" &&
        e.status === "Scheduled" &&
        rainyDates.has(e.date)
    );
  }, [entries, weather.forecast]);

  const handleSkipRainyIrrigation = () => {
    rainyIrrigationMatches.forEach((entry) => toggleEntryStatus(entry.id));
  };

  const today = new Date();
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [selectedDate, setSelectedDate] = useState(
    today.toISOString().slice(0, 10)
  );
  const [cropFilter, setCropFilter] = useState("All Crops");
  const [customCropInput, setCustomCropInput] = useState("");

  // Form state
  const [formCrop, setFormCrop] = useState("Paddy");
  const [formActivity, setFormActivity] = useState<ActivityType>("Sowing");
  const [formDate, setFormDate] = useState(today.toISOString().slice(0, 10));
  const [formPlot, setFormPlot] = useState("");
  const [formNotes, setFormNotes] = useState("");
  const [savedMsg, setSavedMsg] = useState(false);

  const locale =
    i18n.resolvedLanguage === "hi"
      ? "hi-IN"
      : i18n.resolvedLanguage === "bn"
        ? "bn-IN"
        : "en-IN";

  const dayNames = t("days", { returnObjects: true }) as string[];

  const cropAutocompleteOptions = useMemo(() => {
    const map = new Map<
      string,
      { value: string; label: string; subtitle?: string; badge?: string }
    >();
    CROP_DATABASE.forEach((c) => {
      map.set(c.name.toLowerCase(), {
        value: c.name,
        label: c.name,
        subtitle: `${c.displayName} · ${c.season} · ${c.aliases.join(", ")}`,
        badge: c.category,
      });
    });
    allCrops.forEach((name) => {
      if (!map.has(name.toLowerCase())) {
        map.set(name.toLowerCase(), {
          value: name,
          label: name,
          subtitle: name,
        });
      }
    });
    return Array.from(map.values());
  }, [allCrops]);

  const monthTitle = new Date(viewYear, viewMonth, 1).toLocaleDateString(
    locale,
    { month: "long", year: "numeric" }
  );

  const firstDayOffset = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  const filteredEntries = useMemo(() => {
    if (cropFilter === "All Crops") return entries;
    return entries.filter((e) => e.crop === cropFilter);
  }, [entries, cropFilter]);

  const entriesByDate = useMemo(() => {
    const map = new Map<string, typeof entries>();
    filteredEntries.forEach((e) => {
      const list = map.get(e.date) ?? [];
      list.push(e);
      map.set(e.date, list);
    });
    return map;
  }, [filteredEntries]);

  const selectedDayEntries = entriesByDate.get(selectedDate) ?? [];

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const jumpToday = () => {
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
    const iso = today.toISOString().slice(0, 10);
    setSelectedDate(iso);
    setFormDate(iso);
  };

  const handleAddCustomCrop = (nameOverride?: string) => {
    const target = (nameOverride ?? customCropInput).trim();
    if (!target) return;
    addCustomCrop(target);
    setFormCrop(target);
    setCustomCropInput("");
  };

  const handleSaveSchedule = (e: FormEvent) => {
    e.preventDefault();
    const chosenCrop = formCrop.trim() || "Paddy";
    addEntry({
      crop: chosenCrop,
      activity: formActivity,
      date: formDate,
      plotNote: formPlot.trim() || "Main Field",
      notes: formNotes.trim() || `${formActivity} task for ${chosenCrop}`,
    });
    setFormPlot("");
    setFormNotes("");
    setSavedMsg(true);
    window.setTimeout(() => setSavedMsg(false), 2000);
  };

  const downloadFile = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportCsv = () => {
    const header = "Date,Crop,Activity,Plot,Notes,Status";
    const rows = entries.map((e) =>
      [e.date, e.crop, e.activity, e.plotNote, e.notes, e.status]
        .map((val) => `"${String(val).replace(/"/g, '""')}"`)
        .join(",")
    );
    downloadFile([header, ...rows].join("\n"), "agronomy-schedule.csv", "text/csv");
  };

  const handleExportJson = () => {
    downloadFile(
      JSON.stringify({ trackedCrops, entries }, null, 2),
      "agronomy-schedule.json",
      "application/json"
    );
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

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={loadSampleCycle}
              className="cursor-pointer rounded-xl bg-brand px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-dark"
            >
              {t("loadSample")}
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="cursor-pointer rounded-xl border border-brand/20 bg-white px-3.5 py-2 text-xs font-semibold text-brand-dark hover:bg-mint-light"
            >
              {t("exportCsv")}
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="cursor-pointer rounded-xl border border-brand/20 bg-white px-3.5 py-2 text-xs font-semibold text-brand-dark hover:bg-mint-light"
            >
              {t("exportJson")}
            </button>
            <button
              type="button"
              onClick={resetDemo}
              className="cursor-pointer rounded-xl border border-brand/20 bg-white px-3.5 py-2 text-xs font-semibold text-muted hover:bg-cream"
            >
              {t("resetDemo")}
            </button>
          </div>
        </div>

        {/* Weather-Triggered Rain-Skip Banner */}
        {rainyIrrigationMatches.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-[#fff8eb] px-4 py-3">
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#8a570c]">
                {t("rainSkipTitle", {
                  count: rainyIrrigationMatches.length,
                  city: place.city,
                })}
              </p>
              <p className="mt-0.5 text-[11px] text-[#7c4d09]">
                {t("rainSkipAffected")}{" "}
                {rainyIrrigationMatches
                  .slice(0, 4)
                  .map((e) => `${e.crop} (${e.date})`)
                  .join(", ")}
                {rainyIrrigationMatches.length > 4
                  ? ` +${rainyIrrigationMatches.length - 4}`
                  : ""}
                . {t("rainSkipHint")}
              </p>
            </div>
            <button
              type="button"
              onClick={handleSkipRainyIrrigation}
              className="shrink-0 cursor-pointer rounded-xl bg-[#d48b1c] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#be7b15]"
            >
              {t("rainSkipBtn")}
            </button>
          </div>
        )}

        {/* Select Crops You Want to Track */}
        <div className="mt-5 rounded-2xl border border-brand/10 bg-[#fafbf8] p-4">
          <div className="mb-2.5 flex items-center justify-between">
            <div>
              <h2 className="font-bree text-base text-[#182820]">
                {t("trackTitle")}
              </h2>
              <p className="text-xs text-muted">
                {t("trackHint", { count: CROP_DATABASE.length })}
              </p>
            </div>
            <span className="rounded-full bg-mint px-2.5 py-0.5 text-xs font-bold text-brand">
              {t("selectedCount", { count: trackedCrops.length })}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {allCrops.map((crop) => {
              const active = trackedCrops.includes(crop);
              return (
                <button
                  key={crop}
                  type="button"
                  onClick={() => toggleTrackedCrop(crop)}
                  className={`cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition ${
                    active
                      ? "bg-brand text-white"
                      : "border border-brand/20 bg-white text-muted hover:bg-mint-light"
                  }`}
                >
                  {active ? `✓ ${crop}` : crop}
                </button>
              );
            })}
            <div className="flex w-full items-center gap-1.5 sm:w-auto">
              <AutocompleteInput
                value={customCropInput}
                onChange={setCustomCropInput}
                onSelect={(opt) => handleAddCustomCrop(opt.value)}
                options={cropAutocompleteOptions}
                allowCustom
                maxResults={8}
                placeholder={t("addCropPlaceholder")}
                showIcon={false}
                className="w-full sm:w-64"
              />
              <button
                type="button"
                onClick={() => handleAddCustomCrop()}
                className="shrink-0 cursor-pointer rounded-xl bg-brand-dark px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand"
              >
                {t("addCropBtn")}
              </button>
            </div>
          </div>
        </div>

        {/* Main Grid */}
        <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Calendar Grid */}
          <div className="rounded-2xl border border-brand/10 bg-[#fafbf8] p-5 lg:col-span-8">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={prevMonth}
                  className="cursor-pointer rounded-lg border border-brand/15 bg-white px-2.5 py-1 text-xs font-bold text-brand hover:bg-mint-light"
                >
                  ‹
                </button>
                <h2 className="min-w-[150px] text-center font-bree text-lg text-[#182820]">
                  {monthTitle}
                </h2>
                <button
                  type="button"
                  onClick={nextMonth}
                  className="cursor-pointer rounded-lg border border-brand/15 bg-white px-2.5 py-1 text-xs font-bold text-brand hover:bg-mint-light"
                >
                  ›
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={jumpToday}
                  className="cursor-pointer rounded-lg border border-brand/20 bg-white px-3 py-1 text-xs font-semibold text-brand hover:bg-mint-light"
                >
                  {t("today")}
                </button>
                <select
                  value={cropFilter}
                  onChange={(e) => setCropFilter(e.target.value)}
                  className="rounded-lg border border-brand/20 bg-white px-2.5 py-1 text-xs font-semibold text-[#182820]"
                >
                  <option value="All Crops">{t("allCrops")}</option>
                  {allCrops.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mb-3 flex flex-wrap gap-3 text-[11px] font-semibold text-muted">
              {ACTIVITY_TYPES.map((type) => (
                <span key={type} className="flex items-center gap-1.5">
                  <span
                    className={`size-2 rounded-full ${ACTIVITY_COLORS[type].dot}`}
                  />
                  {t(`activities.${type}`)}
                </span>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-muted">
              {dayNames.map((d) => (
                <div key={d} className="py-1.5">
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {Array.from({ length: firstDayOffset }).map((_, i) => (
                <div key={`blank-${i}`} className="h-16 rounded-lg bg-white/40" />
              ))}
              {Array.from({ length: daysInMonth }).map((_, idx) => {
                const day = idx + 1;
                const iso = `${viewYear}-${String(viewMonth + 1).padStart(
                  2,
                  "0"
                )}-${String(day).padStart(2, "0")}`;
                const dayItems = entriesByDate.get(iso) ?? [];
                const isSelected = iso === selectedDate;
                return (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => {
                      setSelectedDate(iso);
                      setFormDate(iso);
                    }}
                    className={`flex h-16 cursor-pointer flex-col items-start overflow-hidden rounded-lg border p-1.5 text-left transition ${
                      isSelected
                        ? "border-brand bg-mint-light ring-1 ring-brand"
                        : "border-brand/10 bg-white hover:border-brand/35"
                    }`}
                  >
                    <span
                      className={`text-[11px] font-bold ${
                        isSelected ? "text-brand" : "text-[#182820]"
                      }`}
                    >
                      {day}
                    </span>
                    <div className="mt-0.5 flex w-full flex-col gap-0.5 overflow-hidden">
                      {dayItems.slice(0, 2).map((item) => {
                        const style = ACTIVITY_COLORS[item.activity];
                        return (
                          <span
                            key={item.id}
                            className={`truncate rounded px-1 text-[9px] font-bold ${style.bg} ${style.text}`}
                          >
                            {item.crop} · {t(`activities.${item.activity}`)}
                          </span>
                        );
                      })}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-brand/10 bg-white p-3">
              <div>
                <p className="text-xs font-bold text-[#182820]">
                  {t("schedulesFor", { date: selectedDate })}
                </p>
                <p className="text-[11px] text-muted">
                  {selectedDayEntries.length === 0
                    ? t("noSchedulesDay")
                    : selectedDayEntries
                        .map((e) => `${e.crop} (${t(`activities.${e.activity}`)})`)
                        .join(" · ")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFormDate(selectedDate)}
                className="cursor-pointer rounded-lg bg-mint px-3 py-1.5 text-xs font-semibold text-brand hover:bg-brand hover:text-white"
              >
                {t("scheduleOnDay")}
              </button>
            </div>
          </div>

          {/* Add Farm Schedule Form */}
          <form
            onSubmit={handleSaveSchedule}
            className="flex flex-col gap-3 rounded-2xl border border-brand/10 bg-[#fafbf8] p-5 lg:col-span-4"
          >
            <h2 className="font-bree text-lg text-[#182820]">
              {t("addTitle")}
            </h2>

            <div>
              <label className="mb-1 block text-xs font-semibold text-muted">
                {t("cropLabel")}
              </label>
              <AutocompleteInput
                value={formCrop}
                onChange={setFormCrop}
                onSelect={(opt) => setFormCrop(opt.value)}
                options={cropAutocompleteOptions}
                allowCustom
                maxResults={8}
                showIcon={false}
                placeholder={t("cropPlaceholder")}
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-xs font-semibold text-muted">
                  {t("activityType")}
                </label>
                <select
                  value={formActivity}
                  onChange={(e) =>
                    setFormActivity(e.target.value as ActivityType)
                  }
                  className="mt-1 w-full rounded-xl border border-brand/20 bg-white px-2.5 py-2 text-sm font-medium outline-none focus:border-brand"
                >
                  {ACTIVITY_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {t(`activities.${type}`)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-muted">
                  {t("dateLabel")}
                </label>
                <input
                  type="date"
                  value={formDate}
                  onChange={(e) => setFormDate(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-brand/20 bg-white px-2.5 py-2 text-xs font-medium outline-none focus:border-brand"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-muted">
                {t("plotLabel")}
              </label>
              <input
                type="text"
                value={formPlot}
                onChange={(e) => setFormPlot(e.target.value)}
                placeholder={t("plotPlaceholder")}
                className="mt-1 w-full rounded-xl border border-brand/20 bg-white px-3 py-2 text-sm outline-none focus:border-brand"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-muted">
                {t("notesLabel")}
              </label>
              <textarea
                rows={3}
                value={formNotes}
                onChange={(e) => setFormNotes(e.target.value)}
                placeholder={t("notesPlaceholder")}
                className="mt-1 w-full rounded-xl border border-brand/20 bg-white px-3 py-2 text-sm outline-none focus:border-brand"
              />
            </div>

            <button
              type="submit"
              className="mt-1 cursor-pointer rounded-xl bg-brand py-2.5 text-sm font-semibold text-white transition hover:bg-brand-dark"
            >
              {savedMsg ? t("saved") : t("saveSchedule")}
            </button>
          </form>
        </div>

        {/* Upcoming & Tracked Schedules */}
        <div className="mt-6">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-bree text-lg text-[#182820]">
              {t("upcomingTitle")}
            </h2>
            <span className="rounded-full bg-cream px-2.5 py-0.5 text-xs font-semibold text-muted">
              {t("entriesCount", { count: entries.length })}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {entries.map((item) => {
              const style = ACTIVITY_COLORS[item.activity];
              return (
                <div
                  key={item.id}
                  className="flex flex-col justify-between rounded-xl border border-brand/10 bg-[#fafbf8] p-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-muted">
                        {item.date}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          item.status === "Completed"
                            ? "bg-[#e3f3e8] text-brand"
                            : "border border-brand/15 bg-white text-muted"
                        }`}
                      >
                        {item.status === "Completed"
                          ? t("completed")
                          : t("planned")}
                      </span>
                    </div>
                    <h3 className="mt-1.5 font-bree text-base text-[#182820]">
                      {item.crop} · {t(`activities.${item.activity}`)}
                    </h3>
                    <p className="mt-0.5 text-xs text-muted">
                      {item.plotNote} — {item.notes}
                    </p>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-brand/10 pt-2.5">
                    <span
                      className={`size-2 rounded-full ${style.dot}`}
                      title={t(`activities.${item.activity}`)}
                    />
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => toggleEntryStatus(item.id)}
                        className="cursor-pointer rounded-md border border-brand/20 bg-white px-2 py-1 text-[10px] font-semibold text-brand hover:bg-mint-light"
                      >
                        {item.status === "Completed"
                          ? t("reopen")
                          : t("markDone")}
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteEntry(item.id)}
                        className="cursor-pointer rounded-md border border-red-200 bg-white px-2 py-1 text-[10px] font-semibold text-red-700 hover:bg-red-50"
                      >
                        {t("delete")}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </main>
  );
}

export default CalendarPage;
