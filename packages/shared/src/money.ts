/**
 * Helpers monétaires. Les montants sont des `number` arrondis à 2 décimales
 * à chaque opération pour éviter les erreurs de virgule flottante.
 * (Les prix d'un bar sont pratiquement toujours des montants ronds ;
 * la précision est largement suffisante pour une devise à 2 décimales.)
 */

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function roundQuantity(value: number): number {
  return Math.round((value + Number.EPSILON) * 1000) / 1000;
}

export function lineTotal(quantity: number, unitPrice: number): number {
  return roundMoney(quantity * unitPrice);
}

export function sumMoney(values: readonly number[]): number {
  return roundMoney(values.reduce((acc, v) => acc + v, 0));
}

export function computeSaleTotal(items: readonly { quantity: number; unitPrice: number }[]): number {
  return sumMoney(items.map((it) => lineTotal(it.quantity, it.unitPrice)));
}

/** Formate un montant selon la devise configurée, ex. "5 000 FC" ou "12,50 $". */
export function formatMoney(amount: number, currencySymbol: string): string {
  const rounded = roundMoney(amount);
  const hasCents = Math.round(rounded * 100) % 100 !== 0;
  const parts = rounded.toFixed(hasCents ? 2 : 0).split(".");
  const intPart = parts[0] ?? "0";
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  const decimalPart = parts[1];
  const num = decimalPart ? `${grouped},${decimalPart}` : grouped;
  return currencySymbol ? `${num} ${currencySymbol}` : num;
}
