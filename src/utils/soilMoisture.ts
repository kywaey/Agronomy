export type SoilProfile = {
    profileAvailable: boolean;
    estimatedMoisturePercent: number | null;
    texture: "sand" | "loam" | "clay" | null;
    fieldCapacityPercent: number | null;
    wiltingPointPercent: number | null;
    summary: string;
    confidence: "low" | "medium" | "high";
    
};
export type SoilData = {
    moisturePercent: number | null;
    profile: SoilProfile | null;
    profileLoading: boolean;
    profileError: string | null;
};

export async function researchSoilProfile(
    latitude: number,
    longitude: number,
    moisturePercent: number | null,
    language: "en" | "hi" | "bn"
): Promise<SoilProfile> {
    const response = await fetch("/api/soil-profile", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "X-App-Language": language,
        },
        body: JSON.stringify({
            latitude,
            longitude,
            moisturePercent,
            language,
        }),
    });

    const text = await response.text();
  let data: unknown = null;

  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error(
        `Server returned non-JSON (${response.status})`
      );
    }
  }

  if (!response.ok) {
    const error = data as { error?: string } | null;
    throw new Error(error?.error ?? "Soil-profile request failed");
  }

  return data as SoilProfile;
}