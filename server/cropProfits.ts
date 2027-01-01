export type CropProfile = {
  crop: string;
  season: "Kharif" | "Rabi" | "Zaid";
  states: string[];
  yieldQuintalsPerAcre: number;
  costPerAcre: number;
  harvestAlias: string[];
  fallbackPricePerQuintal: number;
};

export const CROP_PROFILES: CropProfile[] = [
  {
    crop: "Paddy",
    season: "Kharif",
    states: ["Gujarat", "West Bengal", "Punjab"],
    yieldQuintalsPerAcre: 18,
    costPerAcre: 30000,
    harvestAlias: ["Paddy", "Rice", "Dhan"],
    fallbackPricePerQuintal: 2400,
  },
  {
    crop: "Wheat",
    season: "Rabi",
    states: ["Gujarat", "Punjab", "Haryana", "Uttar Pradesh"],
    yieldQuintalsPerAcre: 20,
    costPerAcre: 28000,
    harvestAlias: ["Wheat"],
    fallbackPricePerQuintal: 2200,
  },
  {
    crop: "Cotton",
    season: "Kharif",
    states: ["Gujarat", "Maharashtra", "Punjab", "Haryana"],
    yieldQuintalsPerAcre: 8,
    costPerAcre: 42000,
    harvestAlias: ["Cotton"],
    fallbackPricePerQuintal: 7200,
  },
  {
    crop: "Groundnut",
    season: "Kharif",
    states: ["Gujarat", "Rajasthan", "Maharashtra", "Andhra Pradesh"],
    yieldQuintalsPerAcre: 12,
    costPerAcre: 32000,
    harvestAlias: ["Groundnut", "Peanut"],
    fallbackPricePerQuintal: 5500,
  },
  {
    crop: "Bajra",
    season: "Kharif",
    states: ["Gujarat", "Rajasthan", "Haryana", "Maharashtra"],
    yieldQuintalsPerAcre: 14,
    costPerAcre: 22000,
    harvestAlias: ["Bajra", "Pearl Millet"],
    fallbackPricePerQuintal: 2200,
  },
  {
    crop: "Maize",
    season: "Kharif",
    states: ["Gujarat", "Punjab", "Haryana", "Karnataka", "Madhya Pradesh"],
    yieldQuintalsPerAcre: 20,
    costPerAcre: 26000,
    harvestAlias: ["Maize", "Corn"],
    fallbackPricePerQuintal: 2200,
  },
  {
    crop: "Soybean",
    season: "Kharif",
    states: ["Madhya Pradesh", "Maharashtra", "Rajasthan", "Karnataka"],
    yieldQuintalsPerAcre: 10,
    costPerAcre: 24000,
    harvestAlias: ["Soyabean", "Soybean", "Soya"],
    fallbackPricePerQuintal: 4500,
  },
  {
    crop: "Mustard",
    season: "Rabi",
    states: ["Rajasthan", "Haryana", "Punjab", "Uttar Pradesh", "Madhya Pradesh"],
    yieldQuintalsPerAcre: 8,
    costPerAcre: 18000,
    harvestAlias: ["Mustard", "Rapeseed", "Sarson"],
    fallbackPricePerQuintal: 5500,
  },
  {
    crop: "Gram",
    season: "Rabi",
    states: ["Madhya Pradesh", "Rajasthan", "Maharashtra", "Karnataka"],
    yieldQuintalsPerAcre: 8,
    costPerAcre: 20000,
    harvestAlias: ["Gram", "Chana", "Bengal Gram"],
    fallbackPricePerQuintal: 5500,
  },
  {
    crop: "Sugarcane",
    season: "Zaid",
    states: ["Uttar Pradesh", "Maharashtra", "Karnataka", "Tamil Nadu", "Gujarat"],
    yieldQuintalsPerAcre: 320,
    costPerAcre: 65000,
    harvestAlias: ["Sugarcane", "Sugar Cane"],
    fallbackPricePerQuintal: 350,
  },
  {
    crop: "Onion",
    season: "Rabi",
    states: ["Maharashtra", "Gujarat", "Karnataka", "Rajasthan"],
    yieldQuintalsPerAcre: 90,
    costPerAcre: 55000,
    harvestAlias: ["Onion", "Red Onion"],
    fallbackPricePerQuintal: 2200,
  },
  {
    crop: "Tomato",
    season: "Zaid",
    states: ["Maharashtra", "Gujarat", "Karnataka", "Andhra Pradesh"],
    yieldQuintalsPerAcre: 120,
    costPerAcre: 70000,
    harvestAlias: ["Tomato"],
    fallbackPricePerQuintal: 1800,
  },
  {
    crop: "Potato",
    season: "Rabi",
    states: ["Uttar Pradesh", "West Bengal", "Punjab", "Gujarat"],
    yieldQuintalsPerAcre: 100,
    costPerAcre: 60000,
    harvestAlias: ["Potato"],
    fallbackPricePerQuintal: 1500,
  },
  {
    crop: "Sunflower",
    season: "Zaid",
    states: ["Karnataka", "Maharashtra", "Andhra Pradesh", "Gujarat"],
    yieldQuintalsPerAcre: 6,
    costPerAcre: 22000,
    harvestAlias: ["Sunflower", "Surya Mukhi"],
    fallbackPricePerQuintal: 6000,
  },
  {
    crop: "Barley",
    season: "Rabi",
    states: ["Rajasthan", "Haryana", "Punjab", "Uttar Pradesh"],
    yieldQuintalsPerAcre: 16,
    costPerAcre: 21000,
    harvestAlias: ["Barley", "Jau"],
    fallbackPricePerQuintal: 2200,
  },
  {
    crop: "Tur",
    season: "Kharif",
    states: ["Maharashtra", "Gujarat", "Karnataka", "Madhya Pradesh"],
    yieldQuintalsPerAcre: 7,
    costPerAcre: 25000,
    harvestAlias: ["Tur", "Arhar", "Pigeon Pea"],
    fallbackPricePerQuintal: 6500,
  },
];

export function calculateProfit(
  crop: CropProfile,
  projectedPricePerQuintal: number,
  areaAcres = 1
) {
  const revenue =
    crop.yieldQuintalsPerAcre *
    projectedPricePerQuintal;

  const profitPerAcre =
    revenue - crop.costPerAcre;

  return {
    crop: crop.crop,
    season: crop.season,
    projectedHarvestPricePerQuintal:
      projectedPricePerQuintal,
    yieldQuintalsPerAcre:
      crop.yieldQuintalsPerAcre,
    costPerAcre: crop.costPerAcre,
    expectedProfitPerAcre: profitPerAcre,
    expectedProfit: profitPerAcre * areaAcres,
  };
}