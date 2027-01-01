import { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import leafInspection from "../../assets/Leaf inspection photo.svg"
import soilandseedling from "../../assets/Soil and seedling photo.svg"
import stormoverfarm from "../../assets/Storm over farm photo.svg"
import mandi from "../../assets/Mandi produce photo.svg"
import dripIrrigation from "../../assets/Drip irrigation photo.svg"
import pestAndWeed from "../../assets/Crop pest inspection photo.png"
import WeatherAlert from "./WeatherAlert";
import Highlights from "./Highlights";
import { useFarmLog } from "../../context/FarmLogContext";
import { ACTIVITY_COLORS } from "../../data/agriData";

function MiniCalendar() {
  const { entries } = useFarmLog();
  const today = new Date();
  const [selectedDay, setSelectedDay] = useState<number>(today.getDate());
  const year = today.getFullYear();
  const month = today.getMonth();

  const monthLabel = today.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  const firstDayOffset = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const entryDays = useMemo(() => {
    const map = new Map<number, string>();
    entries.forEach((e) => {
      const [ey, em, ed] = e.date.split("-").map(Number);
      if (ey === year && em - 1 === month) {
        map.set(ed, e.activity);
      }
    });
    return map;
  }, [entries, year, month]);

  const previewUpcoming = entries.slice(0, 2);

  return (
    <Link
      to="/calendar"
      className="group block rounded-2xl bg-white p-4 text-[#182820] shadow-lg transition hover:-translate-y-0.5"
    >
      <div className="mb-2 flex items-center justify-between">
        <div>
          <p className="font-sans text-[10px] font-bold tracking-[1.2px] text-muted uppercase">
            Farm Calendar
          </p>
          <h3 className="font-bree text-base text-brand-dark">{monthLabel}</h3>
        </div>
        <span className="rounded-full bg-mint px-2.5 py-0.5 text-[11px] font-semibold text-brand">
          {today.toLocaleDateString("en-US", { month: "short" })} {selectedDay}{" "}
          selected
        </span>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-muted">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
          <div key={d} className="py-1">
            {d}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-xs">
        {Array.from({ length: firstDayOffset }).map((_, i) => (
          <div key={`empty-${i}`} />
        ))}
        {Array.from({ length: daysInMonth }).map((_, idx) => {
          const day = idx + 1;
          const isSelected = day === selectedDay;
          const act = entryDays.get(day);
          return (
            <button
              key={day}
              type="button"
              onClick={(e) => {
                e.preventDefault();
                setSelectedDay(day);
              }}
              className={`relative flex h-7 cursor-pointer flex-col items-center justify-center rounded-md text-[11px] font-medium transition ${
                isSelected
                  ? "bg-[#1d73b8] font-bold text-white"
                  : act
                    ? "bg-mint/70 text-brand-dark hover:bg-mint"
                    : "text-[#182820] hover:bg-cream"
              }`}
            >
              {day}
              {act && !isSelected && (
                <span
                  className={`absolute bottom-0.5 size-1 rounded-full ${
                    ACTIVITY_COLORS[act as keyof typeof ACTIVITY_COLORS]?.dot ??
                    "bg-brand"
                  }`}
                />
              )}
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5 border-t border-brand/10 pt-2.5">
        {previewUpcoming.map((item) => (
          <span
            key={item.id}
            className="rounded-md bg-mint-light px-2 py-0.5 text-[10px] font-semibold text-brand-dark"
          >
            {item.date.slice(5)} {item.crop} · {item.activity}
          </span>
        ))}
      </div>
    </Link>
  );
}

function DashboardPage() {
  const [showAlert, setShowAlert] = useState(true);
  const { t } = useTranslation("dashboard");

  const modules = [
    {
      to: "/cropDoctor",
      title: t("cards.diseaseTitle"),
      desc: t("cards.diseaseDesc"),
      accent: "from-[#2d5a34] to-[#17361c]",
      badge: "AI Vision",
      image: leafInspection,
      icon: (
        <svg className="size-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
      ),
    },
    {
      to: "/cropAdvisor",
      title: t("cards.advisorTitle"),
      desc: t("cards.advisorDesc"),
      accent: "from-[#5a4224] to-[#2c4f24]",
      badge: "NPK + Profit",
      image: soilandseedling,
      icon: (
        <svg className="size-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
        </svg>
      ),
    },
    {
      to: "/weather",
      title: t("cards.weatherTitle"),
      desc: t("cards.weatherDesc"),
      accent: "from-[#2d627f] to-[#215931]",
      badge: "5-Day Live",
      image: stormoverfarm,
      icon: (
        <svg className="size-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 15a4 4 0 004 4h9a5 5 0 10-.1-9.999 5.002 5.002 0 10-9.78 2.096A4.001 4.001 0 003 15z" />
        </svg>
      ),
    },
    {
      to: "/markets",
      title: t("cards.marketsTitle"),
      desc: t("cards.marketsDesc"),
      accent: "from-[#9a3b2a] to-[#5d7a22]",
      badge: "Mandi Rates",
      image: mandi,
      icon: (
        <svg className="size-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
        </svg>
      ),
    },
    {
      to: "/smartIrrigation",
      title: t("cards.irrigationTitle"),
      desc: t("cards.irrigationDesc"),
      accent: "from-[#1d5e48] to-[#3f6f2b]",
      badge: "Auto Mode",
      image: dripIrrigation,
      icon: (
        <svg className="size-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 2.69l5.66 5.66a8 8 0 11-11.31 0z" />
        </svg>
      ),
    },
    {
      to: "/pestAndWeed",
      title: t("cards.pestTitle"),
      desc: t("cards.pestDesc"),
      accent: "from-[#4e6d24] to-[#27461f]",
      badge: "Dual Control",
      image: pestAndWeed,
      icon: (
        <svg className="size-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
      ),
    },
  ];

  return (
    <main className="mx-auto flex max-w-[1440px] flex-col gap-5 px-4 pt-4 xl:px-6">
      {/* Dismissible Weather Alert Banner */}
      <WeatherAlert showAlert={showAlert} setShowAlert={setShowAlert} />

      {/* Hero Section + Embedded Farm Calendar Preview */}
      <section className="grid grid-cols-1 items-center gap-6 overflow-hidden rounded-3xl bg-gradient-to-br from-[#235d36] via-[#1b4d2e] to-[#123620] p-6 text-white shadow-md lg:grid-cols-12 lg:p-8">
        <div className="flex flex-col gap-4 lg:col-span-7 xl:col-span-8">
          <span className="w-fit rounded-full bg-white/10 px-3 py-1 font-sans text-[11px] font-bold tracking-[1.4px] text-mint">
            {t("eyebrow")}
          </span>
          <h1 className="font-bree text-3xl leading-tight sm:text-4xl lg:text-[42px]">
            {t("heroTitle")}
          </h1>
          <p className="max-w-2xl font-sans text-[15px] leading-relaxed text-mint/90">
            {t("heroDesc")}
          </p>
          <div className="mt-1 flex flex-wrap gap-3">
            <Link
              to="/cropDoctor"
              className="inline-flex items-center gap-2 rounded-xl bg-[#d48b1c] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#be7b15]"
            >
              <svg className="size-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
              </svg>
              {t("scanLeaf")}
            </Link>
            <Link
              to="/markets"
              className="inline-flex items-center gap-2 rounded-xl border border-mint/40 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20"
            >
              <svg className="size-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
              </svg>
              {t("checkMandi")}
            </Link>
          </div>
        </div>

        <div className="lg:col-span-5 xl:col-span-4">
          <MiniCalendar />
        </div>
      </section>

      {/* Live Field & Market Snapshot */}
      <Highlights />

      {/* DIAGNOSE, PLAN AND SELL 6-Card Grid */}
      <section className="mt-2">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="font-bree text-lg tracking-wide text-brand-dark">
            {t("sectionTitle")}
          </h2>
          <span className="font-sans text-xs font-medium text-muted">
            {t("sectionHint")}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {modules.map((mod) => (
            <Link
              key={mod.to}
              to={mod.to}
              className="group flex flex-col overflow-hidden rounded-2xl border border-brand/10 bg-white shadow-xs transition duration-200 hover:-translate-y-0.5 hover:border-brand/30 hover:shadow-md"
            >
              <div
                className={`relative flex h-28 items-end justify-between bg-gradient-to-br p-4 text-white ${mod.accent}`} style={{backgroundImage: `url(${mod.image})`, backgroundSize: 'cover', backgroundPosition: 'center'}}
              >
                <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur-xs">
                  {mod.badge}
                </span>
                <div className="flex size-10 items-center justify-center rounded-xl bg-white/95 text-brand shadow-xs transition group-hover:scale-105">
                  {mod.icon}
                </div>
              </div>
              <div className="flex flex-1 flex-col p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-bree text-[17px] text-[#182820]">
                    {mod.title}
                  </h3>
                  <span className="text-muted transition group-hover:translate-x-0.5 group-hover:text-brand">
                    →
                  </span>
                </div>
                <p className="mt-1.5 font-sans text-[13.5px] leading-snug text-muted">
                  {mod.desc}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Bottom Farm Calendar Banner */}
      <Link
        to="/calendar"
        className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-brand/15 bg-cream p-5 shadow-xs transition hover:border-brand/35 sm:flex-row sm:items-center"
      >
        <div className="flex items-center gap-3.5">
          <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-[#f3e3bf] text-[#8a570c]">
            <svg className="size-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          </div>
          <div>
            <h3 className="font-bree text-lg text-[#182820]">
              {t("farmCalendar")}
            </h3>
            <p className="font-sans text-[13.5px] text-muted">
              {t("farmCalendarDesc")}
            </p>
          </div>
        </div>
        <span className="shrink-0 rounded-xl border border-brand/25 bg-white px-4 py-2 text-sm font-semibold text-brand transition hover:bg-brand hover:text-white">
          {t("openCalendar")}
        </span>
      </Link>
    </main>
  );
}

export default DashboardPage;
