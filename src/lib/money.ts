const zar = new Intl.NumberFormat("en-ZA", {
  style: "currency",
  currency: "ZAR",
  minimumFractionDigits: 2,
});

/** Format integer cents as "R 1 234,00". */
export function formatZar(cents: number): string {
  return zar.format(cents / 100);
}

/** Free nationwide shipping threshold, in cents (R850). */
export const FREE_SHIPPING_THRESHOLD_CENTS = 85_000;
