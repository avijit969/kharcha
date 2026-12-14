import { useEffect } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import Animated, {
  Easing,
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

import { Icon, type IconName } from "@/components/icons";
import { Screen, Subtle } from "@/components/ui";
import { useThemeColors } from "@/lib/theme";

/**
 * Loading placeholders and empty states.
 *
 * A skeleton rather than a spinner, because Convex queries resolve over a
 * websocket in a few hundred milliseconds — a spinner appears and vanishes,
 * which is more distracting than a shape that turns into the content. So the
 * shape has to be the shape that arrives: each list has its own skeleton.
 */

const PULSE_MS = 900;

/** A pulsing block. Every skeleton is built from these. */
export function Skeleton({
  height,
  className = "",
  radius = 24,
}: {
  height?: number;
  className?: string;
  /** Matched to whatever it stands in for — a 24px card, a 999px pill. */
  radius?: number;
}) {
  const pulse = useSharedValue(1);

  useEffect(() => {
    // Reversing, so it breathes rather than snapping back to full opacity.
    pulse.value = withRepeat(
      withTiming(0.45, { duration: PULSE_MS, easing: Easing.inOut(Easing.quad) }),
      -1,
      true
    );
  }, [pulse]);

  const style = useAnimatedStyle(() => ({ opacity: pulse.value }));

  return (
    <Animated.View entering={FadeIn.duration(180)} className={className}>
      <Animated.View style={[{ height, borderRadius: radius }, style]} className="bg-muted" />
    </Animated.View>
  );
}

/** A line of text. Short of full width, the way a real line ends ragged. */
export function SkeletonLine({ w, h = 11 }: { w: string; h?: number }) {
  return <Skeleton height={h} radius={999} className={w} />;
}

/** Bordered cards in a stack — khata cards, expense cards. */
export function CardListSkeleton({ rows = 4, height = 128 }: { rows?: number; height?: number }) {
  return (
    <View className="gap-2.5">
      {Array.from({ length: rows }, (_, index) => (
        <View key={index} style={{ height }} className="gap-2.5 rounded-3xl border border-border bg-card p-4">
          <SkeletonLine w="w-1/3" h={12} />
          <SkeletonLine w="w-3/5" />
          <SkeletonLine w="w-2/5" />
        </View>
      ))}
    </View>
  );
}

/** Rows divided rather than spaced: an avatar and two lines. */
export function RowListSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <View className="overflow-hidden rounded-3xl border border-border bg-card">
      {Array.from({ length: rows }, (_, index) => (
        <View
          key={index}
          className={`flex-row items-center gap-3 px-4 py-3.5 ${index === rows - 1 ? "" : "border-b border-border"}`}
        >
          <Skeleton height={40} radius={999} className="w-10" />
          <View className="flex-1 gap-2">
            <SkeletonLine w="w-1/2" />
            <SkeletonLine w="w-1/3" h={9} />
          </View>
          <SkeletonLine w="w-14" />
        </View>
      ))}
    </View>
  );
}

/** Two KPI tiles in a row, then a chart card. */
export function DashboardSkeleton() {
  return (
    <View className="gap-4">
      <View className="flex-row gap-3">
        {Array.from({ length: 2 }, (_, index) => (
          <View key={index} className="flex-1 gap-2 rounded-3xl border border-border bg-card p-4">
            <Skeleton height={32} radius={12} className="w-8" />
            <SkeletonLine w="w-2/3" h={10} />
            <Skeleton height={24} radius={8} className="w-20" />
          </View>
        ))}
      </View>
      <View className="gap-3 rounded-3xl border border-border bg-card p-4">
        <View className="gap-1.5">
          <SkeletonLine w="w-1/3" h={14} />
          <SkeletonLine w="w-3/5" h={10} />
        </View>
        <Skeleton height={170} radius={12} />
      </View>
    </View>
  );
}

/** Full-screen wait, for the moment before anything is known. */
export function ScreenLoading() {
  const colors = useThemeColors();
  return (
    <Screen className="items-center justify-center">
      <ActivityIndicator color={colors.primary} />
    </Screen>
  );
}

/** The row under a paginated list while its next page loads. */
export function PageFooter({ loading }: { loading: boolean }) {
  const colors = useThemeColors();
  if (!loading) return null;
  return (
    <View className="items-center py-4">
      <ActivityIndicator color={colors.primary} />
    </View>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: IconName;
  title: string;
  description: string;
  /** A button under the text, e.g. "Create a khata". */
  action?: React.ReactNode;
}) {
  const colors = useThemeColors();
  return (
    <Animated.View entering={FadeIn.duration(280)} className="items-center gap-2 px-8 py-14">
      <View className="mb-1 size-14 items-center justify-center rounded-2xl bg-accent">
        <Icon name={icon} size={26} color={colors.primary} />
      </View>
      <Text className="text-center text-[15px] font-semibold text-foreground">{title}</Text>
      <Subtle className="text-center">{description}</Subtle>
      {action ? <View className="mt-3 self-stretch">{action}</View> : null}
    </Animated.View>
  );
}
