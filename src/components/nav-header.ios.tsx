import { Pressable, Text, useWindowDimensions, View } from "react-native";
import { Stack } from "expo-router";

import { Subtle } from "@/components/ui";
import { useThemeColors } from "@/lib/theme";

import type { NavHeaderProps } from "./nav-header";

export type { NavHeaderProps };

/**
 * The native stack's own header, so the back button is UIKit's — chevron,
 * long-press history and all. The root layout turns the bar on for these
 * routes; this fills in the title and the right-hand items.
 *
 * A heading with a face sits beside the back button rather than centred, as
 * Messages and WhatsApp lay out a conversation — `headerBackVisible` keeps the
 * system button when the bar's left side has a view of its own.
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
  hidden,
}: NavHeaderProps) {
  const colors = useThemeColors();
  const { width } = useWindowDimensions();

  const rich = lead !== undefined || subtitle !== undefined;

  const heading = (
    <>
      {lead}
      <View className="shrink">
        <View className="flex-row items-center gap-1.5">
          {titleStart}
          <Text numberOfLines={1} className="shrink text-[16px] font-semibold text-foreground">
            {title}
          </Text>
          {titleEnd}
        </View>
        {subtitle ? (
          <Subtle numberOfLines={1} className="text-[12px]">
            {subtitle}
          </Subtle>
        ) : null}
      </View>
    </>
  );

  return (
    <>
      <Stack.Header
        hidden={hidden}
        style={{
          backgroundColor: colors.card,
          color: colors.primary,
          shadowColor: children ? "transparent" : undefined,
        }}
      />
      {rich ? (
        <>
          <Stack.Screen options={{ headerBackVisible: true }} />
          <Stack.Toolbar placement="left">
            <Stack.Toolbar.View hidesSharedBackground>
              {onTitlePress ? (
                <Pressable
                  onPress={onTitlePress}
                  accessibilityRole="button"
                  accessibilityLabel={titleLabel}
                  style={{ maxWidth: width - 160 }}
                  className="flex-row items-center gap-2.5 py-1"
                >
                  {heading}
                </Pressable>
              ) : (
                <View style={{ maxWidth: width - 160 }} className="flex-row items-center gap-2.5 py-1">
                  {heading}
                </View>
              )}
            </Stack.Toolbar.View>
          </Stack.Toolbar>
        </>
      ) : (
        <Stack.Title style={{ color: colors.foreground }}>{title}</Stack.Title>
      )}
      {right ? (
        <Stack.Toolbar placement="right">
          <Stack.Toolbar.View hidesSharedBackground>{right}</Stack.Toolbar.View>
        </Stack.Toolbar>
      ) : null}
      {children && !hidden ? (
        <View className="gap-3 border-b border-border bg-card px-4 pb-3 pt-1">{children}</View>
      ) : null}
    </>
  );
}
