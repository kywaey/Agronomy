import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  type ReactNode,
} from "react";
import { DEFAULT_CROP_BADGES, type ActivityType } from "../data/agriData";

export type FarmScheduleEntry = {
  id: string;
  crop: string;
  activity: ActivityType;
  date: string; // YYYY-MM-DD
  plotNote: string;
  notes: string;
  status: "Scheduled" | "Completed";
};

type FarmLogContextValue = {
  entries: FarmScheduleEntry[];
  trackedCrops: string[];
  allCrops: string[];
  addEntry: (entry: Omit<FarmScheduleEntry, "id" | "status">) => void;
  addEntries: (list: Array<Omit<FarmScheduleEntry, "id" | "status">>) => void;
  toggleEntryStatus: (id: string) => void;
  deleteEntry: (id: string) => void;
  toggleTrackedCrop: (crop: string) => void;
  addCustomCrop: (crop: string) => void;
  loadSampleCycle: () => void;
  resetDemo: () => void;
};

const STORAGE_ENTRIES_KEY = "agronomy_farm_entries_v1";
const STORAGE_CROPS_KEY = "agronomy_tracked_crops_v1";
const STORAGE_ALL_CROPS_KEY = "agronomy_all_crops_v1";

function toIsoDate(year: number, monthIndex: number, day: number): string {
  const d = new Date(year, monthIndex, day);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dayStr = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${dayStr}`;
}

export function buildSampleEntries(): FarmScheduleEntry[] {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  return [
    {
      id: "sample-1",
      crop: "Potato",
      activity: "Weeding",
      date: toIsoDate(y, m, Math.max(1, now.getDate() - 2)),
      plotNote: "South Ridge",
      notes: "Earthing up completed",
      status: "Completed",
    },
    {
      id: "sample-2",
      crop: "Wheat",
      activity: "Irrigation",
      date: toIsoDate(y, m, Math.min(28, now.getDate() + 1)),
      plotNote: "East Field 2",
      notes: "Crown root initiation stage",
      status: "Scheduled",
    },
    {
      id: "sample-3",
      crop: "Paddy",
      activity: "Harvesting",
      date: toIsoDate(y, m, Math.min(28, now.getDate() + 3)),
      plotNote: "North Plot A",
      notes: "Check moisture before cutting",
      status: "Scheduled",
    },
    {
      id: "sample-4",
      crop: "Mustard",
      activity: "Fertilizing",
      date: toIsoDate(y, m, Math.min(28, now.getDate() + 7)),
      plotNote: "West Plot B",
      notes: "Top-dress urea lightly",
      status: "Scheduled",
    },
  ];
}

const DEFAULT_TRACKED = ["Paddy", "Wheat", "Mustard"];

const FarmLogContext = createContext<FarmLogContextValue | null>(null);

export function FarmLogProvider({ children }: { children: ReactNode }) {
  const [entries, setEntries] = useState<FarmScheduleEntry[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_ENTRIES_KEY);
      if (raw !== null) {
        const parsed = JSON.parse(raw) as FarmScheduleEntry[];
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return buildSampleEntries();
  });

  const [trackedCrops, setTrackedCrops] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_CROPS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as string[];
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_TRACKED;
  });

  const [allCrops, setAllCrops] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_ALL_CROPS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as string[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_CROP_BADGES;
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_ENTRIES_KEY, JSON.stringify(entries));
    } catch {
      // ignore
    }
  }, [entries]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CROPS_KEY, JSON.stringify(trackedCrops));
    } catch {
      // ignore
    }
  }, [trackedCrops]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_ALL_CROPS_KEY, JSON.stringify(allCrops));
    } catch {
      // ignore
    }
  }, [allCrops]);

  const addEntry = useCallback(
    (entry: Omit<FarmScheduleEntry, "id" | "status">) => {
      const next: FarmScheduleEntry = {
        ...entry,
        id: `entry-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        status: "Scheduled",
      };
      setEntries((prev) => [next, ...prev]);
      setTrackedCrops((prev) =>
        prev.includes(entry.crop) ? prev : [...prev, entry.crop]
      );
      setAllCrops((prev) =>
        prev.includes(entry.crop) ? prev : [...prev, entry.crop]
      );
    },
    []
  );

  const addEntries = useCallback(
    (list: Array<Omit<FarmScheduleEntry, "id" | "status">>) => {
      if (list.length === 0) return;
      const now = Date.now();
      const nextItems: FarmScheduleEntry[] = list.map((entry, i) => ({
        ...entry,
        id: `entry-${now}-${i}-${Math.random().toString(36).slice(2, 6)}`,
        status: "Scheduled",
      }));
      setEntries((prev) => [...nextItems, ...prev]);

      const uniqueCrops = Array.from(new Set(list.map((e) => e.crop)));
      setTrackedCrops((prev) => {
        const additions = uniqueCrops.filter((c) => !prev.includes(c));
        return additions.length > 0 ? [...prev, ...additions] : prev;
      });
      setAllCrops((prev) => {
        const additions = uniqueCrops.filter((c) => !prev.includes(c));
        return additions.length > 0 ? [...prev, ...additions] : prev;
      });
    },
    []
  );

  const toggleEntryStatus = useCallback((id: string) => {
    setEntries((prev) =>
      prev.map((e) =>
        e.id === id
          ? { ...e, status: e.status === "Scheduled" ? "Completed" : "Scheduled" }
          : e
      )
    );
  }, []);

  const deleteEntry = useCallback((id: string) => {
    setEntries((prev) => prev.filter((e) => e.id !== id));
  }, []);

  const toggleTrackedCrop = useCallback((crop: string) => {
    setTrackedCrops((prev) =>
      prev.includes(crop) ? prev.filter((c) => c !== crop) : [...prev, crop]
    );
  }, []);

  const addCustomCrop = useCallback((crop: string) => {
    const clean = crop.trim();
    if (!clean) return;
    setAllCrops((prev) =>
      prev.some((c) => c.toLowerCase() === clean.toLowerCase()) ? prev : [...prev, clean]
    );
    setTrackedCrops((prev) =>
      prev.some((c) => c.toLowerCase() === clean.toLowerCase()) ? prev : [...prev, clean]
    );
  }, []);

  const loadSampleCycle = useCallback(() => {
    setEntries(buildSampleEntries());
    setTrackedCrops(DEFAULT_TRACKED);
  }, []);

  const resetDemo = useCallback(() => {
    setEntries(buildSampleEntries());
    setTrackedCrops(DEFAULT_TRACKED);
    setAllCrops(DEFAULT_CROP_BADGES);
  }, []);

  return (
    <FarmLogContext.Provider
      value={{
        entries,
        trackedCrops,
        allCrops,
        addEntry,
        addEntries,
        toggleEntryStatus,
        deleteEntry,
        toggleTrackedCrop,
        addCustomCrop,
        loadSampleCycle,
        resetDemo,
      }}
    >
      {children}
    </FarmLogContext.Provider>
  );
}

export function useFarmLog(): FarmLogContextValue {
  const ctx = useContext(FarmLogContext);
  if (!ctx) {
    throw new Error("useFarmLog must be used inside FarmLogProvider");
  }
  return ctx;
}
