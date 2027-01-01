import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useLocationContext } from "../../context/LocationContext";

function WeatherPage() {
  const { t } = useTranslation("weather");
  const { place, weather, refreshWeather } = useLocationContext();
  const [smsEnabled, setSmsEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem("agronomy_sms_alerts");
      return saved === null ? true : saved === "true";
    } catch {
      return true;
    }
  });
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem("agronomy_sms_alerts", String(smsEnabled));
    } catch {
      // ignore
    }
  }, [smsEnabled]);

  const toggleSms = () => {
    const next = !smsEnabled;
    setSmsEnabled(next);
    setToast(
      next
        ? t("toastEnabled", { city: place.city })
        : t("toastPaused")
    );
    window.setTimeout(() => setToast(null), 3000);
  };

  const dailyRain = weather.dailyRainSum ?? 0;
  const maxTemp = weather.maxTemperature ?? 38;
  const temp = weather.temperature ?? 31;
  const humidity = weather.humidity ?? 78;
  const wind = weather.windSpeed ?? 14;
  const rainChance = weather.rainChance ?? 85;

  const warningHeadline =
    dailyRain >= 35
      ? t("warningRainTitle")
      : maxTemp >= 38
        ? t("warningHeatTitle")
        : t("warningOkTitle");

  const warningDetail =
    dailyRain >= 35
      ? t("warningRainBody", {
          rain: dailyRain,
          city: place.city,
          state: place.state,
        })
      : maxTemp >= 38
        ? t("warningHeatBody", {
            temp: maxTemp,
            city: place.city,
            state: place.state,
          })
        : t("warningOkBody", { city: place.city, state: place.state });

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

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={refreshWeather}
              className="cursor-pointer rounded-full border border-brand/20 bg-white px-3.5 py-1.5 text-xs font-semibold text-muted transition hover:bg-cream"
            >
              {t("refreshLive")}
            </button>
            <button
              type="button"
              onClick={toggleSms}
              className={`cursor-pointer rounded-full border px-4 py-1.5 text-xs font-bold transition ${
                smsEnabled
                  ? "border-brand bg-mint text-brand"
                  : "border-gray-300 bg-gray-100 text-gray-600"
              }`}
            >
              {t("smsAlerts")} · {smsEnabled ? t("on") : t("off")}
            </button>
          </div>
        </div>

        {toast && (
          <div className="mt-3 rounded-lg bg-mint px-3.5 py-2 text-xs font-semibold text-brand">
            {toast}
          </div>
        )}

        {/* Severe Weather Warning Banner */}
        <div
          className={`mt-5 rounded-xl border border-l-[5px] p-4 ${
            dailyRain >= 35
              ? "border-[#e9b9b9] border-l-[#9D242A] bg-[#FBEBEB] text-[#7C1C21]"
              : maxTemp >= 38
                ? "border-[#ebd09c] border-l-[#BF851D] bg-[#FAEFE2] text-[#805409]"
                : "border-brand/20 border-l-brand bg-[#EDF5ED] text-brand"
          }`}
        >
          <p className="font-bree text-sm">{warningHeadline}</p>
          <p className="mt-0.5 text-xs opacity-95">{warningDetail}</p>
        </div>

        {/* Current Conditions Dark Green Hero */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-gradient-to-r from-[#1b4d2e] to-[#235e39] p-6 text-white shadow-sm">
          <div className="flex items-center gap-4">
            <div className="flex size-14 items-center justify-center rounded-2xl bg-white/10">
              <svg className="size-8 text-mint" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 15a4 4 0 004 4h9a5 5 0 10-.1-9.999 5.002 5.002 0 10-9.78 2.096A4.001 4.001 0 003 15z" />
              </svg>
            </div>
            <div>
              <p className="font-bree text-4xl leading-none">{temp}°C</p>
              <p className="mt-1 text-sm font-semibold text-mint">
                {rainChance >= 50 ? t("partlyCloudyRain") : t("clearHumid")}
              </p>
              <p className="mt-0.5 text-xs text-mint/80">
                {t("metricsLine", { humidity, wind, rain: rainChance })}
              </p>
            </div>
          </div>
          <div className="text-left sm:text-right">
            <p className="text-xs font-semibold tracking-wider text-mint/80 uppercase">
              {t("station")}
            </p>
            <p className="font-bree text-lg">
              {place.city}, {place.state}
            </p>
            <p className="text-[11px] text-mint/70">
              {weather.isDemo ? t("demoData") : t("liveTelemetry")}
            </p>
          </div>
        </div>

        {/* 5-Day Forecast */}
        <div className="mt-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bree text-lg text-[#182820]">
              {t("fiveDayForecast")}
            </h2>
            <span className="rounded-full bg-[#FAEFE2] px-3 py-0.5 text-[11px] font-semibold text-[#8a570c]">
              {t("heatwaveNotice")}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {weather.forecast.map((day) => {
              const isHeatPeak =
                day.conditionLabel.toLowerCase().includes("heat") || day.tempMax >= 38;
              const isRain = day.rainChance >= 40;
              return (
                <div
                  key={day.date}
                  className={`flex flex-col items-center rounded-2xl border p-4 text-center transition ${
                    isHeatPeak
                      ? "border-[#e6c47e] bg-[#fffaf0]"
                      : "border-brand/10 bg-[#fafbf8]"
                  }`}
                >
                  <span className="text-xs font-bold text-muted">{day.dayName}</span>
                  <div className="my-3 flex size-10 items-center justify-center rounded-full bg-white shadow-xs">
                    {isRain ? (
                      <svg className="size-5 text-[#1d85bf]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M3 15a4 4 0 004 4h9a5 5 0 10-.1-9.999 5.002 5.002 0 10-9.78 2.096A4.001 4.001 0 003 15z" />
                      </svg>
                    ) : (
                      <svg className="size-5 text-[#d48b1c]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
                      </svg>
                    )}
                  </div>
                  <p className="font-bree text-base text-[#182820]">
                    {day.tempMin}° / {day.tempMax}°
                  </p>
                  <p
                    className={`mt-1 text-xs font-semibold ${
                      isHeatPeak
                        ? "text-[#b06d0c]"
                        : isRain
                          ? "text-[#0c5680]"
                          : "text-brand"
                    }`}
                  >
                    {day.conditionLabel}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </main>
  );
}

export default WeatherPage;
