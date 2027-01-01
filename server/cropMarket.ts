import type { MarketPrice } from "../src/types/cropMarket";

export function getMockPrices(
  district: string,
  crop: string
): MarketPrice[] {
  return [
    {
      market: `${district} APMC`,
      district,
      modalPrice: crop === "Paddy" ? 2640 : 2380,
      updatedAt: new Date().toISOString(),
    },
  ];
}