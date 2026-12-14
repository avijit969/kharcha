/** IST is UTC+5:30 with no daylight saving. */
export const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;
export const DAY_MS = 24 * 60 * 60 * 1000;

/** "YYYY-MM-DD" of the IST calendar day containing `ts`. */
export function istDateKey(ts: number): string {
  return new Date(ts + IST_OFFSET_MS).toISOString().slice(0, 10);
}

/** Start (ms) of the IST day containing `ts`. */
export function istStartOfDay(ts: number): number {
  return Math.floor((ts + IST_OFFSET_MS) / DAY_MS) * DAY_MS - IST_OFFSET_MS;
}

/** Start (inclusive) and end (exclusive), in ms, of the IST month containing `ts`. */
export function istMonthRange(ts: number): { start: number; end: number } {
  const d = new Date(ts + IST_OFFSET_MS);
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth();
  return {
    start: Date.UTC(y, m, 1) - IST_OFFSET_MS,
    end: Date.UTC(y, m + 1, 1) - IST_OFFSET_MS,
  };
}

/**
 * The reporting window of `days` IST days ending with the day of `now`:
 * `start` inclusive, `end` exclusive, and the day keys oldest first.
 */
export function istWindow(
  now: number,
  days: number,
): { start: number; end: number; keys: string[] } {
  const todayStart = istStartOfDay(now);
  const start = todayStart - (days - 1) * DAY_MS;
  const keys: string[] = [];
  for (let i = 0; i < days; i++) {
    keys.push(istDateKey(start + i * DAY_MS));
  }
  return { start, end: todayStart + DAY_MS, keys };
}
