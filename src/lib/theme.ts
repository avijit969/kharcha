import { useUniwind } from "uniwind";

/**
 * The palette as plain hex, for the places a className cannot reach.
 *
 * react-native-svg takes `fill` and `stroke` as props, gifted-charts takes
 * colours as props, and expo-linear-gradient takes an array — so those read
 * from here. Everything else uses Uniwind classNames (`bg-card`,
 * `text-muted-foreground`) and never touches this.
 *
 * Same values as src/global.css. Change one, change the other.
 */
export const PALETTE = {
  light: {
    background: "#eff3fb",
    foreground: "#1d1d1d",
    card: "#ffffff",
    primary: "#fe8e00",
    primaryForeground: "#ffffff",
    secondary: "#fdf1df",
    tint: "#f8c471",
    muted: "#eef1f7",
    mutedForeground: "#7c7c7c",
    border: "#e3e6ee",
    destructive: "#ef4444",
    success: "#16a34a",
    warning: "#d97706",
    sunken: "#f7f9fd",

    /* The chart ramp is built from the brand orange. */
    series: "#fe8e00",
    seriesTop: "#f8c471",
    seriesAlt: "#a3a8b4",
    grid: "#e9ecf3",
  },
  dark: {
    background: "#0c0c0c",
    foreground: "#fbfbfb",
    card: "#1c1c1c",
    primary: "#ff9a1a",
    primaryForeground: "#140c00",
    secondary: "#2b2116",
    tint: "#f8c471",
    muted: "#2a2a2a",
    mutedForeground: "#aaaaaa",
    border: "#2e2e2e",
    destructive: "#f87171",
    success: "#2ecc71",
    warning: "#f59e0b",
    sunken: "#141414",

    series: "#ff9a1a",
    seriesTop: "#f8c471",
    seriesAlt: "#5f646e",
    grid: "#262626",
  },
} as const;

// Keyed off the light palette but widened to string, so the dark palette is
// assignable to it.
export type ThemeColors = Record<keyof (typeof PALETTE)["light"], string>;

/** The active palette. Follows the device when the theme is set to system. */
export function useThemeColors(): ThemeColors {
  const { theme } = useUniwind();
  return PALETTE[theme === "dark" ? "dark" : "light"];
}
