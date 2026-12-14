import { Uniwind } from "uniwind";

import { readValue, writeValue } from "@/lib/storage";

export const APPEARANCES = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "System" },
] as const;

export type Appearance = (typeof APPEARANCES)[number]["value"];

const KEY = "kharcha.appearance";

const isAppearance = (value: unknown): value is Appearance =>
  value === "light" || value === "dark" || value === "system";

const DEFAULT_APPEARANCE: Appearance = "dark";

// Apply the default before the first render while the saved preference loads.
try {
  Uniwind.setTheme(DEFAULT_APPEARANCE);
} catch {
  // Falls back to Uniwind's own default, which follows the device.
}

/** Applies the saved preference or retries the default after reading storage. */
export async function applyStoredAppearance(): Promise<void> {
  const stored = await readValue(KEY);
  const next: Appearance = isAppearance(stored) ? stored : DEFAULT_APPEARANCE;
  try {
    Uniwind.setTheme(next);
  } catch {
    // Keep the current theme if the requested theme is unavailable.
  }
}

/** Switches the theme and remembers it. */
export async function setAppearance(next: Appearance): Promise<void> {
  Uniwind.setTheme(next);
  await writeValue(KEY, next);
}
