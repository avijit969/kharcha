import type { ReactElement, ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon } from "@/components/icons";
import { Subtle } from "@/components/ui";
import { useThemeColors } from "@/lib/theme";

export type NavHeaderProps = {
  title: string;
  subtitle?: string;
  lead?: ReactNode;
  titleStart?: ReactNode;
  titleEnd?: ReactNode;
  onTitlePress?: () => void;
  titleLabel?: string;
  right?: ReactElement | null;
  children?: ReactNode;
  backLabel?: string;
  hidden?: boolean;
};

/**
 * A pushed screen's header. iOS has its own file that hands the bar to the
 * native stack, so UIKit draws the back button; this is everyone else's.
 */
export function NavHeader({
  title,
  subtitle,
  lead,
  titleStart,
  titleEnd,
  onTitlePress,
  titleLabel,
  right,
  children,
  backLabel = "Back",
  hidden,
}: NavHeaderProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();

  if (hidden) return null;

  const rich = lead !== undefined || subtitle !== undefined || children !== undefined;

  const back = (
    <Pressable
      onPress={() => router.back()}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={backLabel}
      className="-ml-2 h-11 w-11 items-center justify-center rounded-full active:bg-muted"
    >
      <Icon name="back" size={28} color={colors.primary} />
    </Pressable>
  );

  if (!rich) {
    return (
      <View
        style={{ paddingTop: insets.top + 6 }}
        className="flex-row items-center gap-2 border-b border-border bg-card px-2 pb-2.5"
      >
        {back}
        <Text
          numberOfLines={1}
          className="min-w-0 flex-1 text-[16px] font-semibold text-foreground"
        >
          {title}
        </Text>
        {right}
      </View>
    );
  }

  const heading = (
    <>
      {lead}
      <View className="min-w-0 flex-1">
        <View className="flex-row items-center gap-1.5">
          {titleStart}
          <Text numberOfLines={1} className="shrink text-[15px] font-semibold text-foreground">
            {title}
          </Text>
          {titleEnd}
        </View>
        {subtitle ? (
          <Subtle numberOfLines={1} className="text-[11.5px]">
            {subtitle}
          </Subtle>
        ) : null}
      </View>
    </>
  );

  return (
    <View
      style={{ paddingTop: insets.top + 6 }}
      className="gap-3 border-b border-border bg-card px-4 pb-3"
    >
      <View className="flex-row items-center gap-3">
        {back}
        {onTitlePress ? (
          <Pressable
            onPress={onTitlePress}
            accessibilityRole="button"
            accessibilityLabel={titleLabel}
            className="min-w-0 flex-1 flex-row items-center gap-3"
          >
            {heading}
          </Pressable>
        ) : (
          heading
        )}
        {right}
      </View>
      {children}
    </View>
  );
}
