import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  type ReactNode,
} from "react";
import { PRESET_LOCATIONS, type PresetLocation } from "../data/agriData";

export type Coordinates = {
  latitude: number;
  longitude: number;
};

export type PlaceInfo = {
  city: string;
  state: string;
  zone: string;
  nearestPumpMeters: number;
  isManual: boolean;
};

export type DailyForecastDay = {
  date: string;
  dayName: string;
  tempMin: number;
  tempMax: number;
  rainSum: number;
  rainChance: number;
  weatherCode: number;
  conditionLabel: string;
};

export type LiveWeather = {
  temperature: number | null;
  humidity: number | null;
  windSpeed: number | null;
  rainChance: number | null;
  weatherCode: number | null;
  dailyRainSum: number | null;
  weeklyRainSum: number | null;
  maxTemperature: number | null;
  soilMoisturePercent: number | null;
  forecast: DailyForecastDay[];
  loading: boolean;
  isDemo: boolean;
};

type LocationContextValue = {
  coords: Coordinates;
  place: PlaceInfo;
  weather: LiveWeather;
  selectPresetLocation: (preset: PresetLocation) => void;
  useLiveGps: () => void;
  refreshWeather: () => void;
};

const DEFAULT_PRESET = PRESET_LOCATIONS[0]; // Kalyani, West Bengal (matches PPT)

const FALLBACK_FORECAST: DailyForecastDay[] = [
  {
    date: "Mon",
    dayName: "Mon",
    tempMin: 28,
    tempMax: 32,
    rainSum: 14,
    rainChance: 80,
    weatherCode: 63,
    conditionLabel: "80% Rain",
  },
  {
    date: "Tue",
    dayName: "Tue",
    tempMin: 26,
    tempMax: 30,
    rainSum: 46,
    rainChance: 95,
    weatherCode: 65,
    conditionLabel: "95% Rain",
  },
  {
    date: "Wed",
    dayName: "Wed",
    tempMin: 29,
    tempMax: 34,
    rainSum: 4,
    rainChance: 40,
    weatherCode: 51,
    conditionLabel: "40% Rain",
  },
  {
    date: "Thu",
    dayName: "Thu",
    tempMin: 32,
    tempMax: 38,
    rainSum: 0,
    rainChance: 5,
    weatherCode: 0,
    conditionLabel: "Heat Peak",
  },
  {
    date: "Fri",
    dayName: "Fri",
    tempMin: 31,
    tempMax: 36,
    rainSum: 0,
    rainChance: 10,
    weatherCode: 1,
    conditionLabel: "Clear",
  },
];

const FALLBACK_WEATHER: LiveWeather = {
  temperature: 31,
  humidity: 78,
  windSpeed: 14,
  rainChance: 85,
  weatherCode: 63,
  dailyRainSum: 46,
  weeklyRainSum: 64,
  maxTemperature: 38,
  soilMoisturePercent: 68,
  forecast: FALLBACK_FORECAST,
  loading: false,
  isDemo: true,
};

const LocationContext = createContext<LocationContextValue | null>(null);

function describeWeatherCode(code: number, rainChance: number, maxTemp: number): string {
  if (maxTemp >= 38 && rainChance < 20) return "Heat Peak";
  if (rainChance >= 35 || code >= 51) return `${rainChance}% Rain`;
  if (code === 0 || code === 1) return "Clear";
  if (code === 2 || code === 3) return "Cloudy";
  return `${rainChance}% Rain`;
}

export function LocationProvider({ children }: { children: ReactNode }) {
  const [coords, setCoords] = useState<Coordinates>({
    latitude: DEFAULT_PRESET.latitude,
    longitude: DEFAULT_PRESET.longitude,
  });

  const [place, setPlace] = useState<PlaceInfo>({
    city: DEFAULT_PRESET.city,
    state: DEFAULT_PRESET.state,
    zone: DEFAULT_PRESET.zone,
    nearestPumpMeters: DEFAULT_PRESET.nearestPumpMeters,
    isManual: false,
  });

  const [weather, setWeather] = useState<LiveWeather>({
    ...FALLBACK_WEATHER,
    loading: true,
  });

  const [refreshTick, setRefreshTick] = useState(0);

  const reverseGeocode = useCallback(async (lat: number, lon: number) => {
    const params = new URLSearchParams({
      latitude: String(lat),
      longitude: String(lon),
      localityLanguage: "en",
    });

    try {
      const response = await fetch(
        `https://api.bigdatacloud.net/data/reverse-geocode-client?${params}`
      );
      if (!response.ok) return;
      const data = await response.json();
      const city =
        data.city || data.locality || data.principalSubdivision || DEFAULT_PRESET.city;
      const state =
        data.principalSubdivision || data.region || DEFAULT_PRESET.state;
      setPlace({
        city,
        state,
        zone: `${city}, ${state}`,
        nearestPumpMeters: 30,
        isManual: false,
      });
    } catch {
      // keep existing place gracefully
    }
  }, []);

  const useLiveGps = useCallback(() => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      ({ coords: pos }) => {
        const next = { latitude: pos.latitude, longitude: pos.longitude };
        setCoords(next);
        void reverseGeocode(next.latitude, next.longitude);
      },
      () => {
        // user denied or unavailable — keep default preset cleanly
      },
      { timeout: 6000 }
    );
  }, [reverseGeocode]);

  useEffect(() => {
    useLiveGps();
  }, [useLiveGps]);

  useEffect(() => {
    let cancelled = false;

    const fetchWeather = async () => {
      setWeather((prev) => ({ ...prev, loading: true }));
      const params = new URLSearchParams({
        latitude: String(coords.latitude),
        longitude: String(coords.longitude),
        current: "temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m,weather_code",
        hourly: "soil_moisture_0_to_7cm",
        daily:
          "temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,weather_code",
        timezone: "auto",
        forecast_days: "7",
      });

      try {
        const response = await fetch(
          `https://api.open-meteo.com/v1/forecast?${params}`
        );
        if (!response.ok) throw new Error("Weather API unavailable");
        const data = await response.json();
        if (cancelled) return;

        const dailyTimes: string[] = data.daily?.time ?? [];
        const mins: number[] = data.daily?.temperature_2m_min ?? [];
        const maxs: number[] = data.daily?.temperature_2m_max ?? [];
        const rains: number[] = data.daily?.precipitation_sum ?? [];
        const probs: number[] = data.daily?.precipitation_probability_max ?? [];
        const codes: number[] = data.daily?.weather_code ?? [];

        const forecast: DailyForecastDay[] = dailyTimes.slice(0, 5).map((isoDate, i) => {
          const parsed = new Date(`${isoDate}T00:00:00`);
          const dayName = parsed.toLocaleDateString("en-US", { weekday: "short" });
          const rainChance = typeof probs[i] === "number" ? Math.round(probs[i]) : 0;
          const tempMax = typeof maxs[i] === "number" ? Math.round(maxs[i]) : 30;
          const tempMin = typeof mins[i] === "number" ? Math.round(mins[i]) : 22;
          const weatherCode = typeof codes[i] === "number" ? codes[i] : 1;
          return {
            date: isoDate,
            dayName,
            tempMin,
            tempMax,
            rainSum: typeof rains[i] === "number" ? Math.round(rains[i]) : 0,
            rainChance,
            weatherCode,
            conditionLabel: describeWeatherCode(weatherCode, rainChance, tempMax),
          };
        });

        const rawMoisture = data.hourly?.soil_moisture_0_to_7cm?.[0];
        const soilMoisturePercent =
          typeof rawMoisture === "number"
            ? Math.min(95, Math.max(8, Math.round(rawMoisture * 100)))
            : null;

        const weeklyRainSum = Math.round(
          rains.reduce((sum, val) => sum + (typeof val === "number" ? val : 0), 0)
        );

        setWeather({
          temperature:
            typeof data.current?.temperature_2m === "number"
              ? Math.round(data.current.temperature_2m)
              : null,
          humidity:
            typeof data.current?.relative_humidity_2m === "number"
              ? Math.round(data.current.relative_humidity_2m)
              : null,
          windSpeed:
            typeof data.current?.wind_speed_10m === "number"
              ? Math.round(data.current.wind_speed_10m)
              : null,
          rainChance:
            typeof probs[0] === "number" ? Math.round(probs[0]) : 0,
          weatherCode:
            typeof data.current?.weather_code === "number"
              ? data.current.weather_code
              : 0,
          dailyRainSum:
            typeof rains[0] === "number" ? Math.round(rains[0]) : 0,
          weeklyRainSum,
          maxTemperature:
            maxs.length > 0
              ? Math.round(Math.max(...maxs.slice(0, 5)))
              : null,
          soilMoisturePercent,
          forecast: forecast.length >= 5 ? forecast : FALLBACK_FORECAST,
          loading: false,
          isDemo: false,
        });
      } catch {
        if (!cancelled) {
          setWeather({ ...FALLBACK_WEATHER, loading: false, isDemo: true });
        }
      }
    };

    void fetchWeather();
    return () => {
      cancelled = true;
    };
  }, [coords, refreshTick]);

  const selectPresetLocation = useCallback((preset: PresetLocation) => {
    setCoords({ latitude: preset.latitude, longitude: preset.longitude });
    setPlace({
      city: preset.city,
      state: preset.state,
      zone: preset.zone,
      nearestPumpMeters: preset.nearestPumpMeters,
      isManual: true,
    });
  }, []);

  const refreshWeather = useCallback(() => {
    setRefreshTick((t) => t + 1);
  }, []);

  return (
    <LocationContext.Provider
      value={{
        coords,
        place,
        weather,
        selectPresetLocation,
        useLiveGps,
        refreshWeather,
      }}
    >
      {children}
    </LocationContext.Provider>
  );
}

export function useLocationContext(): LocationContextValue {
  const ctx = useContext(LocationContext);
  if (!ctx) {
    throw new Error("useLocationContext must be used inside LocationProvider");
  }
  return ctx;
}
