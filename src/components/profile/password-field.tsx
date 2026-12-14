import { forwardRef, useState } from "react";
import { Text, View, type TextInputInstance, type TextInputProps } from "react-native";

import { Field } from "@/components/form";
import { Icon } from "@/components/icons";
import { Tappable } from "@/components/ui";
import { useThemeColors } from "@/lib/theme";

/** Focuses a `Field` (or `PasswordField`) by ref. */
export function focusField(ref: React.RefObject<TextInputInstance | null>) {
  ref.current?.focus();
}

/**
 * A password field with the show/hide eye and an optional hint underneath.
 *
 * The eye names the action a tap performs: `eye` while hidden, `eye-off`
 * while shown.
 */
export const PasswordField = forwardRef<
  TextInputInstance,
  TextInputProps & { label?: string; hint?: string | null; hintTone?: "muted" | "error"; inSheet?: boolean }
>(function PasswordField({ hint, hintTone = "muted", ...props }, ref) {
  const colors = useThemeColors();
  const [reveal, setReveal] = useState(false);

  return (
    <View className="gap-1.5">
      <Field
        ref={ref}
        icon="lock"
        placeholder="••••••••••"
        secureTextEntry={!reveal}
        autoCapitalize="none"
        autoCorrect={false}
        trailing={
          <Tappable
            onPress={() => setReveal((value) => !value)}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={reveal ? "Hide password" : "Show password"}
            accessibilityState={{ selected: reveal }}
            className="-mr-1 p-1"
          >
            <Icon
              name={reveal ? "eye-off" : "eye"}
              size={19}
              color={reveal ? colors.foreground : colors.mutedForeground}
            />
          </Tappable>
        }
        {...props}
      />
      {hint ? (
        <Text
          style={{ color: hintTone === "error" ? colors.destructive : colors.mutedForeground }}
          className="px-1 text-[12px]"
        >
          {hint}
        </Text>
      ) : null}
    </View>
  );
});
