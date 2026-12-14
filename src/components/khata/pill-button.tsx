import { ActivityIndicator, Text } from "react-native";

import { Icon, type IconName } from "@/components/icons";
import { Tappable } from "@/components/ui";
import { useThemeColors } from "@/lib/theme";

/**
 * A compact pill for a row's trailing action — Accept, Settle, Invite,
 * Remove. The full-height `Button` is for a form's one main action; a list
 * row needs something that sits beside a name without towering over it.
 */
type Tone = "primary" | "secondary" | "destructive" | "muted";

const GROUND: Record<Tone, string> = {
  primary: "bg-primary",
  secondary: "border border-border bg-card",
  destructive: "bg-destructive/10",
  muted: "bg-muted",
};

export function PillButton({
  label,
  onPress,
  tone = "primary",
  icon,
  busy = false,
  disabled = false,
  accessibilityLabel,
}: {
  label: string;
  onPress: () => void;
  tone?: Tone;
  icon?: IconName;
  busy?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
}) {
  const colors = useThemeColors();
  const ink =
    tone === "primary"
      ? colors.primaryForeground
      : tone === "destructive"
        ? colors.destructive
        : tone === "muted"
          ? colors.mutedForeground
          : colors.foreground;
  const inactive = disabled || busy;

  return (
    <Tappable
      onPress={onPress}
      disabled={inactive}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: inactive, busy }}
      style={disabled && !busy ? { opacity: 0.7 } : undefined}
      className={`h-9 flex-row items-center justify-center gap-1.5 rounded-full px-3.5 ${GROUND[tone]}`}
    >
      {busy ? (
        <ActivityIndicator size="small" color={ink} />
      ) : icon ? (
        <Icon name={icon} size={14} color={ink} />
      ) : null}
      <Text style={{ color: ink }} className="text-[12.5px] font-semibold">
        {label}
      </Text>
    </Tappable>
  );
}
