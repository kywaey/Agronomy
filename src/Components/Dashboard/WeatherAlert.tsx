import { useState, type Dispatch, type SetStateAction } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import warningIcon from "../../assets/Vector.svg";
import { useLocationContext } from "../../context/LocationContext";

type WeatherAlertProps = {
  showAlert: boolean;
  setShowAlert: Dispatch<SetStateAction<boolean>>;
};

function WeatherAlert({ showAlert, setShowAlert }: WeatherAlertProps) {
  const { place, weather } = useLocationContext();
  const { t } = useTranslation("weatherAlert");
  const navigate = useNavigate();
  const [isFadingOut, setIsFadingOut] = useState(false);

  const dismissAlert = () => {
    setIsFadingOut(true);
    window.setTimeout(() => {
      setShowAlert(false);
    }, 250);
  };

  if (!showAlert) return null;

  const dailyRain = weather.dailyRainSum ?? 0;
  const weeklyRain = weather.weeklyRainSum ?? 0;

  const alertClasses =
    dailyRain >= 35
      ? "border-l-[#9D242A] bg-[#FBEBEB] text-[#7C1C21]"
      : dailyRain >= 10
        ? "border-l-[#BF851D] bg-[#FAEFE2] text-[#805409]"
        : dailyRain > 0
          ? "border-l-[#075985] bg-[#EBF3FA] text-[#075985]"
          : "border-l-brand bg-[#EDF5ED] text-brand";

  const alertIconBg =
    dailyRain >= 35
      ? "bg-[#F2CACA]"
      : dailyRain >= 10
        ? "bg-[#F3DFBC]"
        : dailyRain > 0
          ? "bg-[#CDE3F5]"
          : "bg-mint";

  const alertText = weather.loading
    ? t("loadingWeather")
    : dailyRain >= 35
      ? t("heavyRain")
      : dailyRain >= 15
        ? t("moderateRain")
        : weeklyRain > 7.5
          ? t("lightRain")
          : weeklyRain > 2.5
            ? t("veryLightRain")
            : t("noRain");

  return (
    <div
      className={`flex flex-col gap-3 rounded-xl border border-l-[5px] border-black/5 px-4 py-3.5 shadow-xs transition-all duration-300 sm:flex-row sm:items-center sm:justify-between ${alertClasses} ${
        isFadingOut ? "translate-y-1 opacity-0" : "translate-y-0 opacity-100"
      }`}
    >
      <div className="flex items-start gap-3 sm:items-center">
        <div
          className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${alertIconBg}`}
        >
          <img src={warningIcon} className="size-4" alt="Warning" />
        </div>
        <div>
          <h2 className="font-bree text-[15px] leading-snug">
            {t("title")} {place.city}, {place.state}
          </h2>
          <p className="font-sans text-[13.5px] opacity-90">{alertText}</p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2.5 sm:pl-4">
        <button
          type="button"
          onClick={() => navigate("/weather")}
          className="cursor-pointer rounded-lg bg-[#9D242A] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#7C1C21]"
        >
          {t("viewForecast")}
        </button>
        <button
          type="button"
          onClick={dismissAlert}
          className="cursor-pointer rounded-lg border border-[#9D242A]/50 bg-white px-3.5 py-2 text-xs font-semibold text-[#9D242A] transition-colors hover:bg-[#f5e7e7]"
        >
          {t("dismiss")}
        </button>
      </div>
    </div>
  );
}

export default WeatherAlert;
