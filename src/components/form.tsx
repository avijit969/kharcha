import { forwardRef } from "react";
import { ActivityIndicator, Text, TextInput, View, type TextInputInstance, type TextInputProps } from "react-native";

import { Icon, type IconName } from "@/components/icons";
import { BottomSheetTextInput } from "@/components/sheet";
import { Tappable } from "@/components/ui";
import { useThemeColors, type ThemeColors } from "@/lib/theme";

/**
 * Buttons, fields and the error banner, shared by every form.
 *
 * Magic Agent draws these inline per screen; here they are pulled out once so
 * the login, the expense sheet and the settle-up sheet cannot drift apart.
 * Heights and radii are Magic Agent's: 48px controls, 16px corners.
 */

type ButtonTone = "primary" | "contrast" | "secondary" | "destructive" | "ghost";

const BUTTON_GROUND: Record<ButtonTone, string> = {
  primary: "bg-primary",
  contrast: "bg-foreground",
  secondary: "border border-border bg-card",
  destructive: "bg-destructive/10",
  ghost: "",
};

const BUTTON_TEXT: Record<ButtonTone, keyof ThemeColors> = {
  primary: "primaryForeground",
  contrast: "background",
  secondary: "foreground",
  destructive: "destructive",
  ghost: "primary",
};

const BUTTON_EDGE: Record<ButtonTone, string> = {
  primary: "bg-primary/55",
  contrast: "bg-foreground/45",
  secondary: "bg-border",
  destructive: "bg-destructive/25",
  ghost: "bg-border",
};
const BUTTON_DEPTH = 4;

export function Button({
  label,
  busyLabel,
  onPress,
  disabled = false,
  busy = false,
  tone = "primary",
  icon,
  raised = false,
  className = "",
}: {
  label: string;
  /** Shown while `busy`, e.g. "Saving…". Defaults to the label. */
  busyLabel?: string;
  onPress: () => void;
  disabled?: boolean;
  busy?: boolean;
  tone?: ButtonTone;
  icon?: IconName;
  raised?: boolean;
  className?: string;
}) {
  const colors = useThemeColors();
  const enabled = !disabled && !busy;
  const text = colors[BUTTON_TEXT[tone]];

  const button = (
    <Tappable
      onPress={onPress}
      disabled={!enabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !enabled, busy }}
      aria-disabled={!enabled}
      pressDepth={raised ? BUTTON_DEPTH : 0}
      className={`h-12 flex-row items-center justify-center gap-2 px-4 ${raised ? "rounded-full" : "rounded-2xl"} ${
        enabled || busy ? BUTTON_GROUND[tone] : "bg-muted"
      } ${raised ? `web:touch-manipulation ${busy || enabled ? "border-t border-background/15" : ""}` : ""} ${className}`}
    >
      {busy ? (
        <ActivityIndicator color={text} />
      ) : icon ? (
        <Icon name={icon} size={18} color={enabled ? text : colors.mutedForeground} />
      ) : null}
      <Text
        style={{ color: enabled || busy ? text : colors.mutedForeground }}
        className="text-[15px] font-semibold"
      >
        {busy ? (busyLabel ?? label) : label}
      </Text>
    </Tappable>
  );

  if (!raised) return button;

  return (
    <View style={{ paddingBottom: BUTTON_DEPTH }}>
      <View
        pointerEvents="none"
        className={`absolute inset-x-0 bottom-0 h-12 rounded-full ${enabled || busy ? BUTTON_EDGE[tone] : "bg-border"}`}
      />
      {button}
    </View>
  );
}

/** A round icon button, for headers and card corners. 44px, the touch minimum. */
export function IconButton({
  icon,
  onPress,
  label,
  tone = "default",
  badge = false,
}: {
  icon: IconName;
  onPress: () => void;
  /** Spoken by screen readers; the icon alone says nothing. */
  label: string;
  tone?: "default" | "primary" | "destructive";
  /** A dot in the corner, e.g. unread notifications. */
  badge?: boolean;
}) {
  const colors = useThemeColors();
  const color = tone === "primary" ? colors.primary : tone === "destructive" ? colors.destructive : colors.foreground;
  return (
    <Tappable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      className="size-11 items-center justify-center rounded-full border border-border bg-card"
    >
      <Icon name={icon} size={20} color={color} />
      {badge ? <View className="absolute right-2.5 top-2.5 size-2 rounded-full bg-destructive" /> : null}
    </Tappable>
  );
}

type FieldProps = TextInputProps & {
  label?: string;
  icon?: IconName;
  /** Right-hand adornment, e.g. the show-password eye. */
  trailing?: React.ReactNode;
  /** Use inside a `Sheet` so the sheet lifts clear of the keyboard. */
  inSheet?: boolean;
};

/** A labelled text field. Inside a sheet pass `inSheet`; see AGENTS.md. */
export const Field = forwardRef<TextInputInstance, FieldProps>(function Field(
  { label, icon, trailing, inSheet = false, style, ...props },
  ref
) {
  const colors = useThemeColors();
  const Input = inSheet ? BottomSheetTextInput : TextInput;
  return (
    <View className="gap-1.5">
      {label ? <Text className="text-[12.5px] font-medium text-foreground">{label}</Text> : null}
      <View className="h-12 flex-row items-center gap-2.5 rounded-2xl border border-border bg-card px-4">
        {icon ? <Icon name={icon} size={18} color={colors.mutedForeground} /> : null}
        <Input
          // BottomSheetTextInput's ref type differs only nominally.
          ref={ref as never}
          placeholderTextColor={colors.mutedForeground}
          style={[{ flex: 1, height: "100%", fontSize: 15, color: colors.foreground }, style]}
          {...props}
        />
        {trailing}
      </View>
    </View>
  );
});

/** A red-tinted line explaining what went wrong. Renders nothing for null. */
export function ErrorBanner({ message }: { message: string | null | undefined }) {
  const colors = useThemeColors();
  if (!message) return null;
  return (
    <View className="flex-row items-start gap-2.5 rounded-2xl border border-destructive/40 bg-destructive/10 p-3">
      <Icon name="alert" size={17} color={colors.destructive} />
      <Text style={{ color: colors.destructive }} className="flex-1 text-[13px]">
        {message}
      </Text>
    </View>
  );
}

/**
 * A choice among a few options as wrapping chips, e.g. category or payment
 * mode. Selected chips fill with the brand tint.
 */
export function ChipGroup<T extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly { value: T; label: string; icon?: IconName; color?: string }[];
  value: T;
  onChange: (next: T) => void;
}) {
  const colors = useThemeColors();
  return (
    <View className="flex-row flex-wrap gap-2">
      {options.map((option) => {
        const selected = option.value === value;
        const tint = option.color ?? colors.primary;
        return (
          <Tappable
            key={option.value}
            onPress={() => onChange(option.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            style={selected ? { backgroundColor: `${tint}1f`, borderColor: tint } : undefined}
            className="h-10 flex-row items-center gap-1.5 rounded-full border border-border bg-card px-3.5"
          >
            {option.icon ? (
              <Icon name={option.icon} size={16} color={selected ? tint : colors.mutedForeground} />
            ) : null}
            <Text
              style={selected ? { color: colors.foreground } : undefined}
              className={`text-[13px] ${selected ? "font-semibold" : "text-muted-foreground"}`}
            >
              {option.label}
            </Text>
          </Tappable>
        );
      })}
    </View>
  );
}
