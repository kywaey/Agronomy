export type PresetLocation = {
  id: string;
  city: string;
  state: string;
  zone: string;
  latitude: number;
  longitude: number;
  nearestPumpMeters: number;
};

export const PRESET_LOCATIONS: PresetLocation[] = [
  { id: "kalyani", city: "Kalyani", state: "West Bengal", zone: "Kalyani, West Bengal (Sub-tropical)", latitude: 22.9751, longitude: 88.4345, nearestPumpMeters: 30 },
  { id: "ahmedabad", city: "Ahmedabad", state: "Gujarat", zone: "Ahmedabad, Gujarat (Semi-arid)", latitude: 23.0225, longitude: 72.5714, nearestPumpMeters: 45 },
  { id: "rajkot", city: "Rajkot", state: "Gujarat", zone: "Rajkot, Gujarat (Saurashtra Semi-arid)", latitude: 22.3039, longitude: 70.8022, nearestPumpMeters: 40 },
  { id: "ludhiana", city: "Ludhiana", state: "Punjab", zone: "Ludhiana, Punjab (Alluvial Plains)", latitude: 30.901, longitude: 75.8573, nearestPumpMeters: 25 },
  { id: "karnal", city: "Karnal", state: "Haryana", zone: "Karnal, Haryana (Indo-Gangetic Plains)", latitude: 29.6857, longitude: 76.9905, nearestPumpMeters: 30 },
  { id: "nashik", city: "Nashik", state: "Maharashtra", zone: "Nashik, Maharashtra (Deccan Plateau)", latitude: 19.9975, longitude: 73.7898, nearestPumpMeters: 50 },
  { id: "pune", city: "Pune", state: "Maharashtra", zone: "Pune, Maharashtra (Western Ghats)", latitude: 18.5204, longitude: 73.8567, nearestPumpMeters: 35 },
  { id: "indore", city: "Indore", state: "Madhya Pradesh", zone: "Indore, Madhya Pradesh (Malwa Plateau)", latitude: 22.7196, longitude: 75.8577, nearestPumpMeters: 40 },
  { id: "jaipur", city: "Jaipur", state: "Rajasthan", zone: "Jaipur, Rajasthan (Arid / Semi-arid)", latitude: 26.9124, longitude: 75.7873, nearestPumpMeters: 60 },
  { id: "lucknow", city: "Lucknow", state: "Uttar Pradesh", zone: "Lucknow, Uttar Pradesh (Central Plains)", latitude: 26.8467, longitude: 80.9462, nearestPumpMeters: 30 },
  { id: "patna", city: "Patna", state: "Bihar", zone: "Patna, Bihar (Middle Gangetic Plains)", latitude: 25.5941, longitude: 85.1376, nearestPumpMeters: 28 },
  { id: "jamshedpur", city: "Sakchi", state: "Jharkhand", zone: "Sakchi, Jharkhand (Eastern Plateau)", latitude: 22.8046, longitude: 86.2029, nearestPumpMeters: 35 },
  { id: "bhubaneswar", city: "Bhubaneswar", state: "Odisha", zone: "Bhubaneswar, Odisha (Coastal Plains)", latitude: 20.2961, longitude: 85.8245, nearestPumpMeters: 32 },
  { id: "hyderabad", city: "Hyderabad", state: "Telangana", zone: "Hyderabad, Telangana (Deccan Semi-arid)", latitude: 17.385, longitude: 78.4867, nearestPumpMeters: 42 },
  { id: "bengaluru", city: "Bengaluru", state: "Karnataka", zone: "Bengaluru, Karnataka (Southern Plateau)", latitude: 12.9716, longitude: 77.5946, nearestPumpMeters: 38 },
  { id: "coimbatore", city: "Coimbatore", state: "Tamil Nadu", zone: "Coimbatore, Tamil Nadu (Western Agro Zone)", latitude: 11.0168, longitude: 76.9558, nearestPumpMeters: 34 },
  { id: "guntur", city: "Guntur", state: "Andhra Pradesh", zone: "Guntur, Andhra Pradesh (Coastal Delta)", latitude: 16.3067, longitude: 80.4365, nearestPumpMeters: 26 },
  { id: "kochi", city: "Kochi", state: "Kerala", zone: "Kochi, Kerala (Humid Tropical)", latitude: 9.9312, longitude: 76.2673, nearestPumpMeters: 20 },
  { id: "guwahati", city: "Guwahati", state: "Assam", zone: "Guwahati, Assam (Brahmaputra Valley)", latitude: 26.1445, longitude: 91.7362, nearestPumpMeters: 22 },
];

export type CropSuitabilityProfile = {
  id: string;
  name: string;
  displayName: string;
  category: "Cereal" | "Pulse" | "Oilseed" | "Cash Crop" | "Vegetable" | "Spice" | "Fruit";
  season: "Kharif" | "Rabi" | "Zaid";
  subtitle: string;
  aliases: string[];
  optimalN: [number, number];
  optimalP: [number, number];
  optimalK: [number, number];
  optimalPH: [number, number];
  dailyWaterMm: number;
  irrigationMethod: string;
  waterSavedNote: string;
  yieldQtPerAcre: number;
  costPerAcre: number;
  avgPricePerQt: number;
  profitMarginPerQt: number;
  bestSellingWindow: string;
  bestMandi: string;
  mandiDistanceKm: number;
  highestOffer: number;
  monthlyTrend: Array<{ month: string; price: number }>;
  accentColor: string;
};

function makeTrend(base: number, factors: number[]): Array<{ month: string; price: number }> {
  const months = ["Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return months.map((month, i) => ({
    month,
    price: Math.round(base * (factors[i] ?? 1)),
  }));
}

export const CROP_DATABASE: CropSuitabilityProfile[] = [
  // Cereals & Millets
  {
    id: "paddy", name: "Paddy", displayName: "Paddy (Rice)", category: "Cereal", season: "Kharif",
    subtitle: "Sub-tropical climate · High local demand",
    aliases: ["dhan", "rice", "chawal", "dhaan"],
    optimalN: [45, 90], optimalP: [30, 60], optimalK: [80, 150], optimalPH: [5.5, 7.2],
    dailyWaterMm: 6.2, irrigationMethod: "Micro-Drip System", waterSavedNote: "32% Water Saved This Month",
    yieldQtPerAcre: 18, costPerAcre: 30000, avgPricePerQt: 2640, profitMarginPerQt: 840,
    bestSellingWindow: "Dec 15 – Jan 10", bestMandi: "Sakchi APMC", mandiDistanceKm: 6, highestOffer: 2680,
    monthlyTrend: makeTrend(2250, [0.93, 0.95, 0.97, 1.0, 0.99, 1.0, 0.98, 1.02, 1.17]), accentColor: "#1b4d2e",
  },
  {
    id: "wheat", name: "Wheat", displayName: "Wheat (Gehu)", category: "Cereal", season: "Rabi",
    subtitle: "High yield · Steady MSP support",
    aliases: ["gehu", "gom", "kanak"],
    optimalN: [60, 110], optimalP: [40, 65], optimalK: [100, 150], optimalPH: [6.0, 7.5],
    dailyWaterMm: 4.5, irrigationMethod: "Precision Sprinkler", waterSavedNote: "29% Water Saved This Month",
    yieldQtPerAcre: 20, costPerAcre: 28000, avgPricePerQt: 2425, profitMarginPerQt: 910,
    bestSellingWindow: "Apr 05 – May 15", bestMandi: "Nadia APMC", mandiDistanceKm: 9, highestOffer: 2480,
    monthlyTrend: makeTrend(2380, [1.0, 1.01, 0.99, 0.97, 0.98, 0.99, 1.0, 1.01, 1.02]), accentColor: "#6e521b",
  },
  {
    id: "maize", name: "Maize", displayName: "Maize (Corn)", category: "Cereal", season: "Kharif",
    subtitle: "Warm-season crop · Well-drained soil",
    aliases: ["makka", "corn", "bhutta"],
    optimalN: [50, 100], optimalP: [35, 65], optimalK: [90, 160], optimalPH: [5.8, 7.5],
    dailyWaterMm: 5.0, irrigationMethod: "Furrow / Drip", waterSavedNote: "24% Water Saved This Month",
    yieldQtPerAcre: 20, costPerAcre: 26000, avgPricePerQt: 2290, profitMarginPerQt: 690,
    bestSellingWindow: "Oct 20 – Nov 25", bestMandi: "Kalyani Mandi", mandiDistanceKm: 8, highestOffer: 2360,
    monthlyTrend: makeTrend(2120, [0.93, 0.95, 0.97, 0.99, 0.98, 1.01, 1.07, 1.09, 1.08]), accentColor: "#8a6d1f",
  },
  {
    id: "bajra", name: "Bajra", displayName: "Bajra (Pearl Millet)", category: "Cereal", season: "Kharif",
    subtitle: "Drought-tolerant · Low water need",
    aliases: ["pearl millet", "millet"],
    optimalN: [30, 65], optimalP: [20, 45], optimalK: [50, 100], optimalPH: [6.0, 8.0],
    dailyWaterMm: 3.1, irrigationMethod: "Sprinkler System", waterSavedNote: "40% Water Saved This Month",
    yieldQtPerAcre: 14, costPerAcre: 20000, avgPricePerQt: 2550, profitMarginPerQt: 780,
    bestSellingWindow: "Oct 15 – Nov 30", bestMandi: "Ahmedabad APMC", mandiDistanceKm: 11, highestOffer: 2640,
    monthlyTrend: makeTrend(2380, [0.96, 0.97, 0.99, 1.01, 1.0, 1.02, 1.05, 1.08, 1.07]), accentColor: "#63724b",
  },
  {
    id: "jowar", name: "Jowar", displayName: "Jowar (Sorghum)", category: "Cereal", season: "Kharif",
    subtitle: "Hardy dryland millet · Fodder + grain",
    aliases: ["sorghum", "milo"],
    optimalN: [35, 70], optimalP: [20, 45], optimalK: [60, 110], optimalPH: [6.0, 7.8],
    dailyWaterMm: 3.2, irrigationMethod: "Sprinkler System", waterSavedNote: "37% Water Saved This Month",
    yieldQtPerAcre: 12, costPerAcre: 19000, avgPricePerQt: 3180, profitMarginPerQt: 920,
    bestSellingWindow: "Nov 01 – Dec 10", bestMandi: "Solapur APMC", mandiDistanceKm: 12, highestOffer: 3260,
    monthlyTrend: makeTrend(2980, [0.95, 0.97, 0.98, 1.0, 1.01, 1.03, 1.05, 1.07, 1.07]), accentColor: "#7e6742",
  },
  {
    id: "ragi", name: "Ragi", displayName: "Ragi (Finger Millet)", category: "Cereal", season: "Kharif",
    subtitle: "High-nutrition millet · Red soil friendly",
    aliases: ["finger millet", "nachni"],
    optimalN: [25, 55], optimalP: [20, 40], optimalK: [50, 95], optimalPH: [5.5, 7.0],
    dailyWaterMm: 3.3, irrigationMethod: "Sprinkler / Rainfed", waterSavedNote: "36% Water Saved This Month",
    yieldQtPerAcre: 11, costPerAcre: 18500, avgPricePerQt: 3850, profitMarginPerQt: 1050,
    bestSellingWindow: "Nov 15 – Jan 05", bestMandi: "Bengaluru APMC", mandiDistanceKm: 14, highestOffer: 3960,
    monthlyTrend: makeTrend(3620, [0.95, 0.97, 0.98, 1.0, 1.02, 1.03, 1.04, 1.06, 1.06]), accentColor: "#6d3b2d",
  },
  {
    id: "barley", name: "Barley", displayName: "Barley (Jau)", category: "Cereal", season: "Rabi",
    subtitle: "Cool-season grain · Tolerates saline soil",
    aliases: ["jau"],
    optimalN: [40, 75], optimalP: [25, 50], optimalK: [60, 120], optimalPH: [6.2, 8.2],
    dailyWaterMm: 3.0, irrigationMethod: "Sprinkler System", waterSavedNote: "34% Water Saved This Month",
    yieldQtPerAcre: 16, costPerAcre: 21000, avgPricePerQt: 2180, profitMarginPerQt: 640,
    bestSellingWindow: "Apr 01 – May 05", bestMandi: "Jaipur APMC", mandiDistanceKm: 13, highestOffer: 2260,
    monthlyTrend: makeTrend(2050, [0.96, 0.97, 0.99, 1.01, 1.02, 1.03, 1.05, 1.06, 1.06]), accentColor: "#8a7545",
  },

  // Pulses
  {
    id: "chickpea", name: "Chickpea", displayName: "Chickpea (Chana / Gram)", category: "Pulse", season: "Rabi",
    subtitle: "Nitrogen fixer · Low input cost",
    aliases: ["chana", "gram", "bengal gram"],
    optimalN: [15, 35], optimalP: [30, 55], optimalK: [60, 110], optimalPH: [6.0, 7.8],
    dailyWaterMm: 2.8, irrigationMethod: "Light Sprinkler", waterSavedNote: "42% Water Saved This Month",
    yieldQtPerAcre: 8, costPerAcre: 20000, avgPricePerQt: 5850, profitMarginPerQt: 1450,
    bestSellingWindow: "Mar 15 – Apr 30", bestMandi: "Indore APMC", mandiDistanceKm: 10, highestOffer: 6020,
    monthlyTrend: makeTrend(5520, [0.96, 0.97, 0.98, 1.0, 1.02, 1.03, 1.05, 1.06, 1.06]), accentColor: "#946c2f",
  },
  {
    id: "tur", name: "Tur", displayName: "Tur / Arhar (Pigeon Pea)", category: "Pulse", season: "Kharif",
    subtitle: "Deep-rooted pulse · Strong MSP demand",
    aliases: ["arhar", "pigeon pea", "toor"],
    optimalN: [15, 35], optimalP: [35, 60], optimalK: [65, 120], optimalPH: [6.0, 7.6],
    dailyWaterMm: 3.4, irrigationMethod: "Drip / Rainfed", waterSavedNote: "35% Water Saved This Month",
    yieldQtPerAcre: 7, costPerAcre: 25000, avgPricePerQt: 9400, profitMarginPerQt: 2650,
    bestSellingWindow: "Jan 15 – Feb 28", bestMandi: "Kalaburagi APMC", mandiDistanceKm: 15, highestOffer: 9650,
    monthlyTrend: makeTrend(8800, [0.94, 0.96, 0.99, 1.01, 1.02, 1.04, 1.06, 1.07, 1.07]), accentColor: "#a0662a",
  },
  {
    id: "moong", name: "Moong", displayName: "Moong (Green Gram)", category: "Pulse", season: "Zaid",
    subtitle: "60-day short cycle · Boosts soil nitrogen",
    aliases: ["green gram", "mung"],
    optimalN: [15, 35], optimalP: [30, 55], optimalK: [55, 105], optimalPH: [6.2, 7.5],
    dailyWaterMm: 3.0, irrigationMethod: "Micro-Sprinkler", waterSavedNote: "38% Water Saved This Month",
    yieldQtPerAcre: 5, costPerAcre: 16000, avgPricePerQt: 8250, profitMarginPerQt: 2100,
    bestSellingWindow: "May 20 – Jun 25", bestMandi: "Merta APMC", mandiDistanceKm: 11, highestOffer: 8420,
    monthlyTrend: makeTrend(7800, [0.97, 0.99, 1.02, 1.04, 1.03, 1.02, 1.04, 1.05, 1.06]), accentColor: "#4d7c34",
  },
  {
    id: "urad", name: "Urad", displayName: "Urad (Black Gram)", category: "Pulse", season: "Kharif",
    subtitle: "Popular dal crop · Rotation friendly",
    aliases: ["black gram", "mungo"],
    optimalN: [15, 35], optimalP: [30, 55], optimalK: [55, 100], optimalPH: [6.0, 7.5],
    dailyWaterMm: 3.1, irrigationMethod: "Sprinkler System", waterSavedNote: "36% Water Saved This Month",
    yieldQtPerAcre: 5, costPerAcre: 16500, avgPricePerQt: 7900, profitMarginPerQt: 1950,
    bestSellingWindow: "Oct 10 – Nov 20", bestMandi: "Guntur APMC", mandiDistanceKm: 12, highestOffer: 8100,
    monthlyTrend: makeTrend(7450, [0.95, 0.97, 0.99, 1.01, 1.02, 1.04, 1.06, 1.06, 1.06]), accentColor: "#3e4a3d",
  },
  {
    id: "lentil", name: "Lentil", displayName: "Lentil (Masoor)", category: "Pulse", season: "Rabi",
    subtitle: "Cool-season legume · Low irrigation",
    aliases: ["masoor", "red lentil"],
    optimalN: [15, 30], optimalP: [30, 50], optimalK: [50, 100], optimalPH: [6.0, 7.5],
    dailyWaterMm: 2.5, irrigationMethod: "Light Sprinkler", waterSavedNote: "44% Water Saved This Month",
    yieldQtPerAcre: 6, costPerAcre: 17000, avgPricePerQt: 6420, profitMarginPerQt: 1620,
    bestSellingWindow: "Mar 20 – Apr 25", bestMandi: "Lucknow APMC", mandiDistanceKm: 10, highestOffer: 6580,
    monthlyTrend: makeTrend(6100, [0.96, 0.97, 0.98, 1.0, 1.02, 1.03, 1.04, 1.05, 1.05]), accentColor: "#9c4e32",
  },

  // Oilseeds
  {
    id: "mustard", name: "Mustard", displayName: "Mustard (Sarson)", category: "Oilseed", season: "Rabi",
    subtitle: "Cool-season rotation · Market opportunity",
    aliases: ["sarson", "rapeseed", "shorshe"],
    optimalN: [35, 75], optimalP: [25, 50], optimalK: [60, 130], optimalPH: [6.0, 7.6],
    dailyWaterMm: 3.4, irrigationMethod: "Sprinkler System", waterSavedNote: "38% Water Saved This Month",
    yieldQtPerAcre: 8, costPerAcre: 18000, avgPricePerQt: 5650, profitMarginPerQt: 1450,
    bestSellingWindow: "Mar 10 – Apr 15", bestMandi: "Ranaghat APMC", mandiDistanceKm: 11, highestOffer: 5790,
    monthlyTrend: makeTrend(5400, [1.0, 0.99, 0.97, 0.98, 1.0, 1.01, 1.02, 1.04, 1.05]), accentColor: "#b48313",
  },
  {
    id: "groundnut", name: "Groundnut", displayName: "Groundnut (Peanut)", category: "Oilseed", season: "Kharif",
    subtitle: "Nitrogen fixer · Oilseed profitability",
    aliases: ["peanut", "mungfali"],
    optimalN: [20, 45], optimalP: [35, 65], optimalK: [70, 120], optimalPH: [6.0, 7.2],
    dailyWaterMm: 4.1, irrigationMethod: "Sprinkler System", waterSavedNote: "27% Water Saved This Month",
    yieldQtPerAcre: 12, costPerAcre: 32000, avgPricePerQt: 5850, profitMarginPerQt: 1320,
    bestSellingWindow: "Nov 05 – Dec 15", bestMandi: "Gondal APMC", mandiDistanceKm: 12, highestOffer: 5980,
    monthlyTrend: makeTrend(5580, [0.97, 0.98, 0.99, 0.98, 1.0, 1.01, 1.02, 1.05, 1.05]), accentColor: "#8b643b",
  },
  {
    id: "soybean", name: "Soybean", displayName: "Soybean (Soyabean)", category: "Oilseed", season: "Kharif",
    subtitle: "Protein-rich oilseed · Malwa belt staple",
    aliases: ["soyabean", "soya"],
    optimalN: [20, 45], optimalP: [40, 70], optimalK: [70, 130], optimalPH: [6.0, 7.2],
    dailyWaterMm: 4.3, irrigationMethod: "Sprinkler / Rainfed", waterSavedNote: "29% Water Saved This Month",
    yieldQtPerAcre: 10, costPerAcre: 24000, avgPricePerQt: 4720, profitMarginPerQt: 1180,
    bestSellingWindow: "Oct 25 – Dec 05", bestMandi: "Indore APMC", mandiDistanceKm: 9, highestOffer: 4860,
    monthlyTrend: makeTrend(4480, [0.95, 0.97, 0.98, 1.0, 1.01, 1.02, 1.04, 1.05, 1.05]), accentColor: "#6c7c2c",
  },
  {
    id: "sunflower", name: "Sunflower", displayName: "Sunflower (Surajmukhi)", category: "Oilseed", season: "Zaid",
    subtitle: "Photo-insensitive oilseed · High oil %",
    aliases: ["surajmukhi", "surya mukhi"],
    optimalN: [40, 75], optimalP: [35, 60], optimalK: [70, 125], optimalPH: [6.0, 7.5],
    dailyWaterMm: 3.9, irrigationMethod: "Drip Irrigation", waterSavedNote: "31% Water Saved This Month",
    yieldQtPerAcre: 7, costPerAcre: 22000, avgPricePerQt: 6450, profitMarginPerQt: 1580,
    bestSellingWindow: "May 15 – Jun 30", bestMandi: "Raichur APMC", mandiDistanceKm: 13, highestOffer: 6620,
    monthlyTrend: makeTrend(6120, [0.96, 0.98, 1.01, 1.02, 1.01, 1.03, 1.04, 1.05, 1.05]), accentColor: "#c48a10",
  },
  {
    id: "sesame", name: "Sesame", displayName: "Sesame (Til)", category: "Oilseed", season: "Kharif",
    subtitle: "Export-grade oilseed · Drought resilient",
    aliases: ["til", "gingelly"],
    optimalN: [25, 50], optimalP: [20, 40], optimalK: [45, 90], optimalPH: [5.8, 7.8],
    dailyWaterMm: 2.7, irrigationMethod: "Sprinkler System", waterSavedNote: "41% Water Saved This Month",
    yieldQtPerAcre: 4, costPerAcre: 14000, avgPricePerQt: 13200, profitMarginPerQt: 3400,
    bestSellingWindow: "Oct 15 – Nov 30", bestMandi: "Unjha APMC", mandiDistanceKm: 14, highestOffer: 13600,
    monthlyTrend: makeTrend(12500, [0.95, 0.97, 0.99, 1.01, 1.02, 1.03, 1.05, 1.06, 1.06]), accentColor: "#8c6d46",
  },
  {
    id: "castor", name: "Castor", displayName: "Castor (Arandi)", category: "Oilseed", season: "Kharif",
    subtitle: "Industrial oilseed · Gujarat specialty",
    aliases: ["arandi", "eranda"],
    optimalN: [35, 70], optimalP: [25, 45], optimalK: [50, 95], optimalPH: [6.0, 8.0],
    dailyWaterMm: 3.3, irrigationMethod: "Drip Irrigation", waterSavedNote: "39% Water Saved This Month",
    yieldQtPerAcre: 10, costPerAcre: 23000, avgPricePerQt: 6150, profitMarginPerQt: 1450,
    bestSellingWindow: "Feb 01 – Mar 15", bestMandi: "Patan APMC", mandiDistanceKm: 11, highestOffer: 6280,
    monthlyTrend: makeTrend(5860, [0.96, 0.98, 0.99, 1.0, 1.01, 1.02, 1.03, 1.04, 1.05]), accentColor: "#5e6a47",
  },

  // Cash Crops
  {
    id: "cotton", name: "Cotton", displayName: "Cotton (Kapas)", category: "Cash Crop", season: "Kharif",
    subtitle: "Export staple · Suited to black soil",
    aliases: ["kapas", "rui"],
    optimalN: [50, 95], optimalP: [30, 55], optimalK: [85, 145], optimalPH: [6.2, 8.0],
    dailyWaterMm: 5.8, irrigationMethod: "Drip Irrigation", waterSavedNote: "36% Water Saved This Month",
    yieldQtPerAcre: 8, costPerAcre: 42000, avgPricePerQt: 7350, profitMarginPerQt: 1650,
    bestSellingWindow: "Dec 01 – Jan 25", bestMandi: "Rajkot APMC", mandiDistanceKm: 15, highestOffer: 7520,
    monthlyTrend: makeTrend(7050, [0.98, 0.99, 1.0, 1.01, 1.0, 1.01, 1.02, 1.03, 1.04]), accentColor: "#466353",
  },
  {
    id: "sugarcane", name: "Sugarcane", displayName: "Sugarcane (Ganna)", category: "Cash Crop", season: "Zaid",
    subtitle: "High biomass · Assured sugar mill pricing",
    aliases: ["ganna", "aakh"],
    optimalN: [90, 150], optimalP: [45, 80], optimalK: [100, 175], optimalPH: [6.0, 7.8],
    dailyWaterMm: 7.4, irrigationMethod: "Subsurface Drip", waterSavedNote: "43% Water Saved This Month",
    yieldQtPerAcre: 320, costPerAcre: 65000, avgPricePerQt: 355, profitMarginPerQt: 150,
    bestSellingWindow: "Dec 10 – Feb 20", bestMandi: "Muzaffarnagar Mill", mandiDistanceKm: 12, highestOffer: 370,
    monthlyTrend: makeTrend(340, [0.97, 0.98, 0.99, 1.0, 1.01, 1.02, 1.03, 1.04, 1.04]), accentColor: "#49702b",
  },
  {
    id: "jute", name: "Jute", displayName: "Jute (Pat / Golden Fiber)", category: "Cash Crop", season: "Kharif",
    subtitle: "Humid delta fiber · West Bengal staple",
    aliases: ["pat", "paat", "golden fiber"],
    optimalN: [40, 80], optimalP: [25, 45], optimalK: [60, 110], optimalPH: [5.5, 7.0],
    dailyWaterMm: 5.5, irrigationMethod: "Flood / Furrow", waterSavedNote: "22% Water Saved This Month",
    yieldQtPerAcre: 11, costPerAcre: 24000, avgPricePerQt: 5350, profitMarginPerQt: 1240,
    bestSellingWindow: "Aug 15 – Sep 30", bestMandi: "Hooghly APMC", mandiDistanceKm: 10, highestOffer: 5490,
    monthlyTrend: makeTrend(5100, [0.95, 0.97, 1.0, 1.03, 1.05, 1.06, 1.04, 1.05, 1.05]), accentColor: "#6d6033",
  },

  // Vegetables
  {
    id: "potato", name: "Potato", displayName: "Potato (Aloo)", category: "Vegetable", season: "Rabi",
    subtitle: "High cash return · Cool winter crop",
    aliases: ["aloo", "alu"],
    optimalN: [70, 120], optimalP: [45, 80], optimalK: [110, 180], optimalPH: [5.2, 6.6],
    dailyWaterMm: 4.8, irrigationMethod: "Micro-Drip System", waterSavedNote: "35% Water Saved This Month",
    yieldQtPerAcre: 100, costPerAcre: 60000, avgPricePerQt: 1620, profitMarginPerQt: 520,
    bestSellingWindow: "Feb 15 – Mar 20", bestMandi: "Hooghly Mandi", mandiDistanceKm: 14, highestOffer: 1690,
    monthlyTrend: makeTrend(1480, [0.89, 0.93, 0.98, 1.01, 1.03, 1.04, 1.07, 1.11, 1.09]), accentColor: "#7c5c3c",
  },
  {
    id: "tomato", name: "Tomato", displayName: "Tomato (Tamatar)", category: "Vegetable", season: "Zaid",
    subtitle: "Short cycle · Strong urban demand",
    aliases: ["tamatar"],
    optimalN: [55, 100], optimalP: [40, 75], optimalK: [100, 160], optimalPH: [6.0, 7.0],
    dailyWaterMm: 5.4, irrigationMethod: "Drip Fertigation", waterSavedNote: "41% Water Saved This Month",
    yieldQtPerAcre: 120, costPerAcre: 70000, avgPricePerQt: 1950, profitMarginPerQt: 610,
    bestSellingWindow: "Nov 10 – Dec 20", bestMandi: "Barasat APMC", mandiDistanceKm: 16, highestOffer: 2040,
    monthlyTrend: makeTrend(1850, [0.76, 0.88, 1.03, 1.22, 1.09, 1.0, 1.04, 1.12, 1.05]), accentColor: "#a63a2b",
  },
  {
    id: "onion", name: "Onion", displayName: "Onion (Pyaz)", category: "Vegetable", season: "Rabi",
    subtitle: "Storage-friendly bulb · High price spikes",
    aliases: ["pyaz", "peyaj", "kanda"],
    optimalN: [55, 95], optimalP: [35, 65], optimalK: [90, 150], optimalPH: [6.0, 7.2],
    dailyWaterMm: 4.4, irrigationMethod: "Micro-Sprinkler", waterSavedNote: "33% Water Saved This Month",
    yieldQtPerAcre: 90, costPerAcre: 55000, avgPricePerQt: 2380, profitMarginPerQt: 740,
    bestSellingWindow: "Sep 15 – Nov 10", bestMandi: "Lasalgaon APMC", mandiDistanceKm: 13, highestOffer: 2490,
    monthlyTrend: makeTrend(2120, [0.85, 0.9, 0.95, 1.02, 1.08, 1.15, 1.2, 1.14, 1.12]), accentColor: "#7e3a59",
  },
  {
    id: "brinjal", name: "Brinjal", displayName: "Brinjal (Eggplant / Baingan)", category: "Vegetable", season: "Kharif",
    subtitle: "Continuous harvest · Year-round market",
    aliases: ["eggplant", "baingan", "begun"],
    optimalN: [55, 95], optimalP: [35, 60], optimalK: [85, 140], optimalPH: [5.8, 6.8],
    dailyWaterMm: 4.9, irrigationMethod: "Drip Irrigation", waterSavedNote: "34% Water Saved This Month",
    yieldQtPerAcre: 110, costPerAcre: 52000, avgPricePerQt: 1840, profitMarginPerQt: 590,
    bestSellingWindow: "Nov 01 – Jan 15", bestMandi: "Barasat APMC", mandiDistanceKm: 11, highestOffer: 1920,
    monthlyTrend: makeTrend(1720, [0.92, 0.96, 1.0, 1.04, 1.05, 1.02, 1.05, 1.08, 1.07]), accentColor: "#5a346e",
  },
  {
    id: "cabbage", name: "Cabbage", displayName: "Cabbage (Patta Gobhi)", category: "Vegetable", season: "Rabi",
    subtitle: "Crisp winter brassica · Fast turnover",
    aliases: ["patta gobhi", "bandhakopi"],
    optimalN: [65, 115], optimalP: [40, 70], optimalK: [90, 150], optimalPH: [6.0, 6.8],
    dailyWaterMm: 4.2, irrigationMethod: "Drip Irrigation", waterSavedNote: "31% Water Saved This Month",
    yieldQtPerAcre: 130, costPerAcre: 42000, avgPricePerQt: 1180, profitMarginPerQt: 380,
    bestSellingWindow: "Dec 15 – Feb 10", bestMandi: "Kalyani Mandi", mandiDistanceKm: 8, highestOffer: 1240,
    monthlyTrend: makeTrend(1120, [0.9, 0.94, 0.98, 1.03, 1.05, 1.07, 1.08, 1.06, 1.05]), accentColor: "#35704a",
  },
  {
    id: "cauliflower", name: "Cauliflower", displayName: "Cauliflower (Phool Gobhi)", category: "Vegetable", season: "Rabi",
    subtitle: "Premium cool-season curd crop",
    aliases: ["phool gobhi", "fulkopi"],
    optimalN: [65, 115], optimalP: [40, 75], optimalK: [95, 155], optimalPH: [6.0, 7.0],
    dailyWaterMm: 4.3, irrigationMethod: "Micro-Sprinkler", waterSavedNote: "30% Water Saved This Month",
    yieldQtPerAcre: 105, costPerAcre: 48000, avgPricePerQt: 1650, profitMarginPerQt: 510,
    bestSellingWindow: "Nov 15 – Jan 20", bestMandi: "Ranaghat APMC", mandiDistanceKm: 9, highestOffer: 1740,
    monthlyTrend: makeTrend(1550, [0.91, 0.95, 1.0, 1.06, 1.08, 1.1, 1.09, 1.07, 1.06]), accentColor: "#5c6f5f",
  },
  {
    id: "okra", name: "Okra", displayName: "Okra (Bhindi / Ladyfinger)", category: "Vegetable", season: "Zaid",
    subtitle: "Warm-weather pod crop · Frequent picking",
    aliases: ["bhindi", "ladyfinger", "dherosh"],
    optimalN: [45, 85], optimalP: [30, 55], optimalK: [70, 125], optimalPH: [6.0, 7.0],
    dailyWaterMm: 4.6, irrigationMethod: "Drip Irrigation", waterSavedNote: "33% Water Saved This Month",
    yieldQtPerAcre: 55, costPerAcre: 36000, avgPricePerQt: 2650, profitMarginPerQt: 820,
    bestSellingWindow: "Apr 15 – Jun 15", bestMandi: "Ahmedabad APMC", mandiDistanceKm: 10, highestOffer: 2780,
    monthlyTrend: makeTrend(2450, [1.05, 1.08, 1.06, 1.01, 0.98, 1.0, 1.02, 1.06, 1.08]), accentColor: "#3f7a38",
  },

  // Spices
  {
    id: "chilli", name: "Chilli", displayName: "Chilli (Mirchi)", category: "Spice", season: "Kharif",
    subtitle: "High-value spice · Dry & green markets",
    aliases: ["mirchi", "lonka", "pepper"],
    optimalN: [50, 95], optimalP: [35, 65], optimalK: [85, 145], optimalPH: [6.0, 7.2],
    dailyWaterMm: 4.7, irrigationMethod: "Drip Fertigation", waterSavedNote: "37% Water Saved This Month",
    yieldQtPerAcre: 14, costPerAcre: 55000, avgPricePerQt: 14800, profitMarginPerQt: 3900,
    bestSellingWindow: "Jan 15 – Mar 10", bestMandi: "Guntur APMC", mandiDistanceKm: 10, highestOffer: 15400,
    monthlyTrend: makeTrend(13900, [0.95, 0.98, 1.0, 1.02, 1.03, 1.04, 1.05, 1.06, 1.06]), accentColor: "#b52f24",
  },
  {
    id: "turmeric", name: "Turmeric", displayName: "Turmeric (Haldi)", category: "Spice", season: "Kharif",
    subtitle: "Long-duration rhizome · Strong export value",
    aliases: ["haldi", "holud"],
    optimalN: [55, 100], optimalP: [35, 65], optimalK: [95, 165], optimalPH: [5.5, 7.0],
    dailyWaterMm: 5.2, irrigationMethod: "Drip Irrigation", waterSavedNote: "34% Water Saved This Month",
    yieldQtPerAcre: 24, costPerAcre: 75000, avgPricePerQt: 12400, profitMarginPerQt: 3200,
    bestSellingWindow: "Feb 15 – Apr 10", bestMandi: "Erode APMC", mandiDistanceKm: 16, highestOffer: 12850,
    monthlyTrend: makeTrend(11600, [0.94, 0.96, 0.98, 1.0, 1.02, 1.04, 1.05, 1.06, 1.07]), accentColor: "#c48414",
  },
  {
    id: "garlic", name: "Garlic", displayName: "Garlic (Lahsun)", category: "Spice", season: "Rabi",
    subtitle: "Premium spice bulb · High net ROI",
    aliases: ["lahsun", "rosun"],
    optimalN: [50, 90], optimalP: [35, 60], optimalK: [85, 140], optimalPH: [6.0, 7.2],
    dailyWaterMm: 3.8, irrigationMethod: "Micro-Drip System", waterSavedNote: "36% Water Saved This Month",
    yieldQtPerAcre: 36, costPerAcre: 68000, avgPricePerQt: 9600, profitMarginPerQt: 2800,
    bestSellingWindow: "Apr 01 – Jun 15", bestMandi: "Neemuch APMC", mandiDistanceKm: 14, highestOffer: 9950,
    monthlyTrend: makeTrend(8900, [0.93, 0.96, 1.0, 1.03, 1.05, 1.06, 1.07, 1.08, 1.08]), accentColor: "#756758",
  },
  {
    id: "cumin", name: "Cumin", displayName: "Cumin (Jeera)", category: "Spice", season: "Rabi",
    subtitle: "Export spice · Semi-arid Gujarat/Rajasthan",
    aliases: ["jeera", "jira"],
    optimalN: [20, 45], optimalP: [20, 40], optimalK: [45, 90], optimalPH: [6.5, 8.0],
    dailyWaterMm: 2.3, irrigationMethod: "Light Sprinkler", waterSavedNote: "45% Water Saved This Month",
    yieldQtPerAcre: 4, costPerAcre: 24000, avgPricePerQt: 24800, profitMarginPerQt: 6400,
    bestSellingWindow: "Mar 10 – Apr 30", bestMandi: "Unjha APMC", mandiDistanceKm: 11, highestOffer: 25600,
    monthlyTrend: makeTrend(23500, [0.96, 0.98, 1.0, 1.01, 1.03, 1.04, 1.05, 1.05, 1.06]), accentColor: "#6e5c3e",
  },

  // Fruits
  {
    id: "banana", name: "Banana", displayName: "Banana (Kela)", category: "Fruit", season: "Kharif",
    subtitle: "Year-round cash fruit · High drip efficiency",
    aliases: ["kela", "kola"],
    optimalN: [85, 140], optimalP: [40, 70], optimalK: [120, 200], optimalPH: [6.0, 7.5],
    dailyWaterMm: 6.5, irrigationMethod: "Drip Fertigation", waterSavedNote: "42% Water Saved This Month",
    yieldQtPerAcre: 180, costPerAcre: 95000, avgPricePerQt: 1850, profitMarginPerQt: 580,
    bestSellingWindow: "Aug 15 – Oct 30", bestMandi: "Jalgaon APMC", mandiDistanceKm: 14, highestOffer: 1940,
    monthlyTrend: makeTrend(1720, [0.94, 0.97, 1.01, 1.05, 1.08, 1.07, 1.06, 1.05, 1.07]), accentColor: "#8f851e",
  },
  {
    id: "mango", name: "Mango", displayName: "Mango (Aam)", category: "Fruit", season: "Zaid",
    subtitle: "Orchard staple · Strong summer export",
    aliases: ["aam", "alphonso", "kesar"],
    optimalN: [50, 95], optimalP: [30, 55], optimalK: [85, 145], optimalPH: [5.5, 7.5],
    dailyWaterMm: 4.8, irrigationMethod: "Ring Drip System", waterSavedNote: "39% Water Saved This Month",
    yieldQtPerAcre: 45, costPerAcre: 48000, avgPricePerQt: 5400, profitMarginPerQt: 1650,
    bestSellingWindow: "Apr 20 – Jun 20", bestMandi: "Ratnagiri APMC", mandiDistanceKm: 18, highestOffer: 5680,
    monthlyTrend: makeTrend(5050, [1.06, 1.1, 1.08, 0.98, 0.95, 0.97, 1.0, 1.04, 1.07]), accentColor: "#c77d16",
  },
];

export function findCropProfile(nameOrQuery: string): CropSuitabilityProfile {
  const q = nameOrQuery.trim().toLowerCase();
  const exact = CROP_DATABASE.find(
    (c) =>
      c.name.toLowerCase() === q ||
      c.displayName.toLowerCase() === q ||
      c.aliases.some((a) => a.toLowerCase() === q)
  );
  if (exact) return exact;

  const partial = CROP_DATABASE.find(
    (c) =>
      c.name.toLowerCase().includes(q) ||
      c.displayName.toLowerCase().includes(q) ||
      c.aliases.some((a) => a.toLowerCase().includes(q))
  );
  if (partial) return partial;

  // Dynamic profile for ANY custom crop the user enters
  const cleanName = nameOrQuery.trim() || "Custom Crop";
  return {
    id: cleanName.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    name: cleanName,
    displayName: cleanName,
    category: "Cash Crop",
    season: "Kharif",
    subtitle: "Custom crop profile · Baseline agronomy estimates",
    aliases: [],
    optimalN: [45, 90],
    optimalP: [30, 60],
    optimalK: [75, 140],
    optimalPH: [6.0, 7.4],
    dailyWaterMm: 4.5,
    irrigationMethod: "Micro-Drip System",
    waterSavedNote: "30% Water Saved (Estimated)",
    yieldQtPerAcre: 16,
    costPerAcre: 28000,
    avgPricePerQt: 3200,
    profitMarginPerQt: 850,
    bestSellingWindow: "Nov 15 – Jan 15",
    bestMandi: "Local APMC",
    mandiDistanceKm: 10,
    highestOffer: 3320,
    monthlyTrend: makeTrend(3050, [0.95, 0.96, 0.98, 1.0, 1.01, 1.02, 1.04, 1.05, 1.05]),
    accentColor: "#1b4d2e",
  };
}

export type PestWeedEntry = {
  id: string;
  name: string;
  scientificName: string;
  category: "Insect Pests" | "Weeds";
  riskLevel: "High Risk" | "Moderate Risk" | "Low Risk";
  regionStatus: string;
  affectedCrops: string[];
  symptoms: string;
  organicControl: string;
  chemicalControl: string;
};

export const PEST_WEED_LIBRARY: PestWeedEntry[] = [
  {
    id: "fall-armyworm", name: "Fall Armyworm", scientificName: "Spodoptera frugiperda",
    category: "Insect Pests", riskLevel: "High Risk", regionStatus: "Active in Region",
    affectedCrops: ["Maize", "Paddy", "Jowar", "Sugarcane"],
    symptoms: "Window-pane leaf feeding on young whorls, ragged edges, and sawdust-like frass inside the central shoot.",
    organicControl: "Consider organic control for early larvae and encourage natural predators such as parasitoid wasps and ladybugs. Spray Neem oil (Azadirachtin 1500 ppm @ 5 ml/L) in late evening.",
    chemicalControl: "Follow local guidance and product label instructions. Wear protective gear and observe the pre-harvest interval. Emamectin benzoate 5% SG when >10% whorl damage is exceeded.",
  },
  {
    id: "brown-planthopper", name: "Brown Planthopper", scientificName: "Nilaparvata lugens",
    category: "Insect Pests", riskLevel: "High Risk", regionStatus: "Watchlist in Kharif",
    affectedCrops: ["Paddy"],
    symptoms: "Circular patches of yellowing and drying rice plants ('hopper burn') starting near the water line.",
    organicControl: "Maintain alternate wetting and drying to reduce humidity at plant base. Conserve wolf spiders and mirid bugs; avoid excessive nitrogen.",
    chemicalControl: "Apply Pymetrozine 50% WG or Dinotefuran 20% SG directed at the stem base only when threshold exceeds 10–15 hoppers per hill.",
  },
  {
    id: "bollworm", name: "Pink Bollworm", scientificName: "Pectinophora gossypiella",
    category: "Insect Pests", riskLevel: "High Risk", regionStatus: "Cotton Belt Alert",
    affectedCrops: ["Cotton", "Okra"],
    symptoms: "Rosette flowers, pin-hole entry marks on green bolls, and stained/damaged lint inside.",
    organicControl: "Install pheromone traps (8/acre) from 45 DAS, practice timely termination, and destroy leftover cotton stalks.",
    chemicalControl: "Use label-recommended Profenofos or Chlorantraniliprole strictly when trap catch exceeds 8 moths/night for 3 consecutive days.",
  },
  {
    id: "aphids", name: "Mustard Aphid", scientificName: "Lipaphis erysimi",
    category: "Insect Pests", riskLevel: "Moderate Risk", regionStatus: "Seasonal Alert",
    affectedCrops: ["Mustard", "Wheat", "Potato", "Cabbage", "Cauliflower"],
    symptoms: "Sticky honeydew on leaves, curled young shoots, and dense clusters of green-yellow insects on flower buds.",
    organicControl: "Install yellow sticky traps (10–12/acre). Encourage ladybird beetles and spray insecticidal soap or 3% neem seed kernel extract.",
    chemicalControl: "Use Imidacloprid 17.8% SL or Thiamethoxam 25% WG only if infestation crosses 50 aphids per 10 cm twig. Spray in evening to protect bees.",
  },
  {
    id: "whitefly", name: "Whitefly", scientificName: "Bemisia tabaci",
    category: "Insect Pests", riskLevel: "Moderate Risk", regionStatus: "Monitor Closely",
    affectedCrops: ["Cotton", "Tomato", "Chilli", "Brinjal", "Okra"],
    symptoms: "Clouds of tiny white insects when foliage is disturbed; leaf yellowing, stunted growth, and viral leaf curl risk.",
    organicControl: "Use yellow sticky traps and reflective silver mulch. Apply neem oil 2% or Beauveria bassiana biopesticide.",
    chemicalControl: "Rotate mode of action (Spiromesifen or Diafenthiuron) if >6–8 adults per leaf are counted; avoid broad-spectrum pyrethroids.",
  },
  {
    id: "thrips", name: "Thrips", scientificName: "Thrips tabaci",
    category: "Insect Pests", riskLevel: "Moderate Risk", regionStatus: "Active in Dry Spells",
    affectedCrops: ["Onion", "Garlic", "Chilli", "Cotton"],
    symptoms: "Silvery white streaks on leaves, upward curling tips, and stunted bulb or pod growth.",
    organicControl: "Install blue sticky traps (10/acre), maintain uniform moisture, and spray neem oil + soap emulsion.",
    chemicalControl: "Apply Fipronil 5% SC or Spinetoram strictly per label interval when >15–20 thrips per plant appear.",
  },
  {
    id: "fruit-borer", name: "Fruit & Shoot Borer", scientificName: "Leucinodes orbonalis",
    category: "Insect Pests", riskLevel: "High Risk", regionStatus: "Active in Vegetables",
    affectedCrops: ["Brinjal", "Tomato", "Okra"],
    symptoms: "Drooping withered terminal shoots and bore holes in fruits filled with frass.",
    organicControl: "Clip and destroy drooping shoots weekly. Install pheromone traps and spray Bacillus thuringiensis (Bt).",
    chemicalControl: "Rotate Spinosad or Emamectin benzoate per pre-harvest label intervals.",
  },
  {
    id: "parthenium", name: "Parthenium / Congress Grass", scientificName: "Parthenium hysterophorus",
    category: "Weeds", riskLevel: "High Risk", regionStatus: "Active on Bunds",
    affectedCrops: ["All field crops", "Fallow margins"],
    symptoms: "Deeply lobed feathery leaves with clusters of small white star-shaped flowers; suppresses germination and causes skin irritation.",
    organicControl: "Manual uprooting before flowering with gloves + straw mulching cuts spread by 75%. Sow competitive marigold or Cassia tora along bunds.",
    chemicalControl: "For non-crop areas/bunds, follow label-approved spot spraying (Glyphosate 41% SL before seed set). Avoid drift onto standing crops.",
  },
  {
    id: "phalaris-minor", name: "Gulli Danda (Canary Grass)", scientificName: "Phalaris minor",
    category: "Weeds", riskLevel: "Moderate Risk", regionStatus: "Rabi Wheat Belt",
    affectedCrops: ["Wheat", "Barley"],
    symptoms: "Narrow grass blades mimicking young wheat seedlings; steals nitrogen and water during the first 45 days.",
    organicControl: "Use zero-tillage with rice straw mulch, practice stale seedbed before sowing, and rotate wheat with mustard or chickpea.",
    chemicalControl: "Apply approved pre-emergence Pendimethalin or post-emergence Sulfosulfuron / Clodinafop strictly at 30–35 DAS per label.",
  },
  {
    id: "cyperus", name: "Purple Nutsedge (Motha)", scientificName: "Cyperus rotundus",
    category: "Weeds", riskLevel: "Moderate Risk", regionStatus: "Persistent Perennial",
    affectedCrops: ["Paddy", "Maize", "Sugarcane", "Potato", "Onion"],
    symptoms: "Triangular green stems rising from underground nut-like tubers; regrows rapidly after shallow hoeing.",
    organicControl: "Deep summer ploughing exposes tubers to sunlight. Use dense cover crops or black polythene mulch in vegetable beds.",
    chemicalControl: "Targeted spot application of Halosulfuron-methyl in maize/sugarcane where registered, strictly adhering to waiting periods.",
  },
];

export type SampleDiagnosis = {
  crop?: string;
  disease: string;
  confidence: number;
  pathogen: string;
  severity: "Mild (Early Stage)" | "Moderate" | "Severe";
  summary: string;
  recommendedAction: string;
  organicSteps: string[];
  chemicalSteps: string[];
};

export const SAMPLE_TOMATO_DIAGNOSIS: SampleDiagnosis = {
  crop: "Tomato",
  disease: "Early Blight detected",
  confidence: 94,
  pathogen: "Alternaria solani",
  severity: "Mild (Early Stage)",
  summary: "Concentric dark brown rings ('target spots') with faint yellowing halos visible on lower leaf surfaces.",
  recommendedAction: "Prune affected lower leaves, apply copper-based fungicide or neem oil solution.",
  organicSteps: [
    "Remove and destroy infected lower leaves to stop spore splashing.",
    "Spray Neem oil (5 ml/L) or Trichoderma viride every 7 days in the morning.",
    "Switch from overhead watering to drip or base irrigation.",
  ],
  chemicalSteps: [
    "If lesions spread above 20% canopy, apply Copper Oxychloride 50% WP or Mancozeb per label dosage.",
    "Observe a 7-day pre-harvest interval and wear gloves/mask while spraying.",
  ],
};

export type ActivityType =
  | "Sowing"
  | "Harvesting"
  | "Irrigation"
  | "Fertilizing"
  | "Spraying"
  | "Weeding";

export const ACTIVITY_COLORS: Record<ActivityType, { bg: string; text: string; dot: string }> = {
  Sowing: { bg: "bg-[#e3f3e8]", text: "text-[#1b4d2e]", dot: "bg-[#227a43]" },
  Harvesting: { bg: "bg-[#fdf1dc]", text: "text-[#8a570c]", dot: "bg-[#d48b1c]" },
  Irrigation: { bg: "bg-[#e2f1fb]", text: "text-[#0c5680]", dot: "bg-[#1d85bf]" },
  Fertilizing: { bg: "bg-[#f0e8fb]", text: "text-[#582e8a]", dot: "bg-[#7f49c2]" },
  Spraying: { bg: "bg-[#fde8e6]", text: "text-[#8f2920]", dot: "bg-[#c84336]" },
  Weeding: { bg: "bg-[#eef5d8]", text: "text-[#4c6111]", dot: "bg-[#75961c]" },
};

export const DEFAULT_CROP_BADGES = [
  "Paddy",
  "Wheat",
  "Mustard",
  "Maize",
  "Tomato",
  "Potato",
  "Chickpea",
];
