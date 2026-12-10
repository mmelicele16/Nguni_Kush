/**
 * Formats a demonstration price. The ngunikush.co.za demonstration catalogue is
 * priced in "coins" (stored as 100 minor units per coin in the legacy *ZarCents
 * fields). No conversion to rand is defined, so none is applied or implied.
 */
export function formatCoins(minorUnits: number): string {
  const coins = minorUnits / 100;
  const text = Number.isInteger(coins) ? String(coins) : coins.toFixed(2);
  return `${text} ${coins === 1 ? "coin" : "coins"}`;
}
