import { ConvexError } from "convex/values";

/** Round to paise (2 decimals). */
export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Validate a positive rupee amount and round it to paise. */
export function cleanAmount(amount: number): number {
  if (!Number.isFinite(amount) || round2(amount) <= 0) {
    throw new ConvexError("Amount must be greater than zero");
  }
  if (amount > 1e10) {
    throw new ConvexError("Amount is too large");
  }
  return round2(amount);
}

/**
 * Split `amount` equally among `count` people, in paise, so the shares sum
 * exactly to `amount`. The first shares get the leftover paise.
 */
export function equalShares(amount: number, count: number): number[] {
  const totalPaise = Math.round(amount * 100);
  const base = Math.floor(totalPaise / count);
  const remainder = totalPaise - base * count;
  return Array.from(
    { length: count },
    (_, i) => (base + (i < remainder ? 1 : 0)) / 100,
  );
}

/** Format rupees with Indian digit grouping, e.g. 1234567.5 -> "12,34,567.50". */
export function formatRupees(amount: number): string {
  const paise = Math.round(Math.abs(amount) * 100);
  const whole = Math.floor(paise / 100).toString();
  const fraction = paise % 100;
  let grouped = whole;
  if (whole.length > 3) {
    const last3 = whole.slice(-3);
    const rest = whole.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",");
    grouped = `${rest},${last3}`;
  }
  const sign = amount < 0 ? "-" : "";
  return fraction === 0
    ? `${sign}${grouped}`
    : `${sign}${grouped}.${fraction.toString().padStart(2, "0")}`;
}
