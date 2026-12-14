import { Uniwind } from "uniwind";

import { readValue, writeValue } from "@/lib/storage";

/**
 * The theme, and the fact that light is the default rather than the device's
 * setting.
 *
 * Uniwind follows the system out of the box, and it does not remember a choice
 * across launches — so without this, picking Light and restarting put you back
 * on whatever the phone was set to. Both halves are handled here: light is
 * applied immediately, and a saved preference overrides it once storage has
 * been read.
 */

export const APPEARANCES = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "System" },
] as const;

export type Appearance = (typeof APPEARANCES)[number]["value"];

const KEY = "kharcha.appearance";

const isAppearance = (value: unknown): value is Appearance =>
  value === "light" || value === "dark" || value === "system";

/**
 * Applied at module load, not in an effect.
 *
 * Reading storage is asynchronous, so an effect lands a frame or two after the
 * first paint — on a phone set to dark that shows as the app opening dark and
 * snapping to light. Setting it synchronously here means the first paint is
 * already light, and the stored preference (if any) replaces it a moment later.
 *
 * Wrapped, because a theme that is somehow not registered must not take the
 * whole app down over a colour.
 */
const DEFAULT_APPEARANCE: Appearance = "light";

try {
  Uniwind.setTheme(DEFAULT_APPEARANCE);
} catch {
  // Falls back to Uniwind's own default, which follows the device.
}

/**
 * Reads the saved preference and applies it. Called once, from the root.
 *
 * Falls back to light rather than returning early, so this also re-asserts the
 * default. If the module-scope call above failed for any reason, that failure
 * would otherwise be invisible — the app would just open in the device's theme
 * and nothing would say why.
 */
export async function applyStoredAppearance(): Promise<void> {
  const stored = await readValue(KEY);
  const next: Appearance = isAppearance(stored) ? stored : DEFAULT_APPEARANCE;
  try {
    Uniwind.setTheme(next);
  } catch {
    // Same reasoning as above.
  }
}

/** Switches the theme and remembers it. */
export async function setAppearance(next: Appearance): Promise<void> {
  Uniwind.setTheme(next);
  await writeValue(KEY, next);
}
