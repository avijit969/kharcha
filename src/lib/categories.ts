import type { IconName } from "@/components/icons";

/**
 * Expense categories and payment modes.
 *
 * The values are what the backend stores (convex/kharchas.ts), so they must
 * not change; labels, icons and colours are free to. The colours are the
 * original app's category colours, reused for chart slices and chips.
 */
export const CATEGORIES = [
  { value: "food", label: "Food", icon: "food", color: "#ff6b6b" },
  { value: "transport", label: "Transport", icon: "transport", color: "#14b8a6" },
  { value: "shopping", label: "Shopping", icon: "shopping", color: "#3b9fd1" },
  { value: "healthcare", label: "Health", icon: "healthcare", color: "#ff9f43" },
  { value: "utilities", label: "Utilities", icon: "utilities", color: "#eab308" },
  { value: "entertainment", label: "Entertainment", icon: "entertainment", color: "#a55eea" },
  { value: "travel", label: "Travel", icon: "travel", color: "#22c55e" },
  { value: "fuel", label: "Fuel", icon: "fuel", color: "#778ca3" },
  { value: "others", label: "Others", icon: "others", color: "#94a3b8" },
] as const satisfies readonly { value: string; label: string; icon: IconName; color: string }[];

export type Category = (typeof CATEGORIES)[number]["value"];

export function category(value: string | null | undefined) {
  return CATEGORIES.find((entry) => entry.value === value) ?? CATEGORIES[CATEGORIES.length - 1];
}

/** How an expense was paid. */
export const PAYMENT_MODES = [
  { value: "cash", label: "Cash", icon: "cash" },
  { value: "online", label: "Online", icon: "online" },
  { value: "card", label: "Card", icon: "card" },
] as const satisfies readonly { value: string; label: string; icon: IconName }[];

/** How a debt was settled. */
export const SETTLE_MODES = [
  { value: "cash", label: "Cash", icon: "cash" },
  { value: "upi", label: "UPI", icon: "upi" },
  { value: "bank_transfer", label: "Bank", icon: "bank" },
] as const satisfies readonly { value: string; label: string; icon: IconName }[];

export function paymentModeLabel(value: string | null | undefined): string {
  return (
    [...PAYMENT_MODES, ...SETTLE_MODES].find((entry) => entry.value === value)?.label ?? "Cash"
  );
}
