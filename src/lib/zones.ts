export type DeliveryZone =
  | "johannesburg"
  | "pretoria"
  | "cape_town"
  | "durban"
  | "nationwide";

export const CITY_OPTIONS = [
  { value: "johannesburg", label: "Johannesburg" },
  { value: "pretoria", label: "Pretoria" },
  { value: "cape_town", label: "Cape Town" },
  { value: "durban", label: "Durban" },
  { value: "other", label: "Elsewhere in South Africa" },
] as const;

export type CityValue = (typeof CITY_OPTIONS)[number]["value"];

export function isCityValue(v: string): v is CityValue {
  return CITY_OPTIONS.some((c) => c.value === v);
}

/**
 * Derive the delivery zone from the chosen city. Always computed SERVER-side
 * so a member can't pick themselves a zone they don't qualify for.
 */
export function zoneForCity(city: CityValue): DeliveryZone {
  return city === "other" ? "nationwide" : city;
}

export function cityLabel(city: string): string {
  return CITY_OPTIONS.find((c) => c.value === city)?.label ?? city;
}
