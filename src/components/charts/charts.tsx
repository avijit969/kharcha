import { useId, useState } from "react";
import { Text, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { BarChart, PieChart } from "react-native-gifted-charts";
import Svg, { Defs, LinearGradient, Path, Stop } from "react-native-svg";

import { moneyCompact } from "@/lib/format";
import { useThemeColors } from "@/lib/theme";

/**
 * Charts on react-native-gifted-charts (drawn with react-native-svg), ported
 * from Magic Agent.
 *
 * Flat, not extruded: a bar's lit top face reads as part of its height and a
 * tilted pie makes the near slices look bigger, so `isThreeD` stays off.
 */

/** One group of bars. Leave `secondary` off for a single series. */
export type BarDatum = { label: string; primary: number; secondary?: number };

/** A ring slice. `color` is the slice's own, e.g. a category colour. */
export type Slice = { key: string; label: string; value: number; color: string };

// ------------------------------------------------------------ grouped bars

/** Below this a bar is a sliver, so the chart scrolls instead of shrinking. */
const MIN_BAR_WIDTH = 9;

/**
 * One or two series, one group of bars per label, in rupees.
 *
 * gifted-charts groups bars by interleaving them into one array and letting
 * each item carry its own trailing `spacing` — the first of a pair sits tight
 * against its partner, the second opens the gap to the next group.
 */
export function GroupedBarChart({
  data,
  height = 190,
  showValues = false,
}: {
  data: BarDatum[];
  height?: number;
  /** Prints each bar's value above it, compact. Zeros are left off. */
  showValues?: boolean;
}) {
  const colors = useThemeColors();
  const [width, setWidth] = useState(0);

  const paired = data.some((group) => group.secondary !== undefined);
  const perGroup = paired ? 2 : 1;

  // A floor of 1, or an all-zero window gives the library a zero maxValue.
  const max = Math.max(1, ...data.flatMap((group) => [group.primary, group.secondary ?? 0]));

  const groupGap = 16;
  const pairGap = paired ? 2 : 0;

  const available = Math.max(0, width - 16);
  const fitted = data.length
    ? Math.floor((available - data.length * (groupGap + pairGap)) / (data.length * perGroup))
    : MIN_BAR_WIDTH;
  const barWidth = Math.max(MIN_BAR_WIDTH, Math.min(36, fitted));
  const scrolls = fitted < MIN_BAR_WIDTH;

  const topLabel = (value: number) =>
    showValues && value > 0
      ? () => (
          <Text numberOfLines={1} style={{ color: colors.mutedForeground, fontSize: 9 }}>
            {moneyCompact(value)}
          </Text>
        )
      : undefined;

  const bars = data.flatMap((group) => {
    const first = {
      value: group.primary,
      label: group.label,
      spacing: paired ? pairGap : groupGap,
      frontColor: colors.series,
      labelTextStyle: { color: colors.mutedForeground, fontSize: 10 },
      topLabelComponent: topLabel(group.primary),
    };
    if (!paired) return [first];
    const secondary = group.secondary ?? 0;
    return [first, { value: secondary, frontColor: colors.seriesAlt, topLabelComponent: topLabel(secondary) }];
  });

  return (
    <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      {width > 0 ? (
        <BarChart
          data={bars}
          width={width - 16}
          height={height}
          barWidth={barWidth}
          barBorderTopLeftRadius={3}
          barBorderTopRightRadius={3}
          spacing={groupGap}
          initialSpacing={8}
          endSpacing={0}
          maxValue={showValues ? max * 1.18 : max}
          noOfSections={3}
          isAnimated
          animationDuration={620}
          rulesColor={colors.grid}
          rulesThickness={1}
          xAxisColor={colors.border}
          xAxisThickness={1}
          yAxisThickness={0}
          hideYAxisText
          disableScroll={!scrolls}
        />
      ) : null}
    </View>
  );
}

export function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <View className="flex-row flex-wrap gap-x-4 gap-y-1">
      {items.map((item) => (
        <View key={item.label} className="flex-row items-center gap-1.5">
          <View style={{ backgroundColor: item.color }} className="size-2.5 rounded-sm" />
          <Text className="text-[11px] text-muted-foreground">{item.label}</Text>
        </View>
      ))}
    </View>
  );
}

// ----------------------------------------------------------------- donut

/**
 * Shares of a whole as a ring. Read straight on, so a slice's angle is the only
 * thing carrying its value; the legend does the labelling, and the hole holds
 * whatever `center` draws (the total, typically).
 */
export function DonutChart({
  data,
  size = 150,
  thickness = 24,
  center,
}: {
  data: Slice[];
  size?: number;
  thickness?: number;
  center?: React.ReactNode;
}) {
  const colors = useThemeColors();
  const slices = data
    .filter((slice) => slice.value > 0)
    .map((slice) => ({ value: slice.value, color: slice.color, text: slice.label }));

  if (slices.length === 0) return null;

  return (
    <Animated.View entering={FadeIn.duration(420)}>
      <PieChart
        data={slices}
        donut
        radius={size / 2}
        innerRadius={Math.max(8, size / 2 - thickness)}
        innerCircleColor={colors.card}
        // A hairline in the card's own colour, so adjacent slices read as separate.
        strokeColor={colors.card}
        strokeWidth={slices.length > 1 ? 2 : 0}
        shadow={false}
        centerLabelComponent={center ? () => center : undefined}
      />
    </Animated.View>
  );
}

// --------------------------------------------------------------- sparkline

/**
 * The trend under a KPI. Two paths, not gifted-charts: at 64x22 a full chart
 * component's spacing and measurement pass is all overhead.
 */
export function Sparkline({
  points,
  width = 64,
  height = 22,
  color,
}: {
  /** Already scaled into 0–1; see `normalise`. */
  points: number[];
  width?: number;
  height?: number;
  color: string;
}) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  if (points.length < 2) return null;

  const step = width / (points.length - 1);
  const y = (value: number) => height - 1 - value * (height - 2);
  const line = points.map((value, index) => `${index === 0 ? "M" : "L"}${index * step},${y(value)}`).join(" ");

  return (
    <Svg width={width} height={height}>
      <Defs>
        <LinearGradient id={`spark${id}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={color} stopOpacity="0.28" />
          <Stop offset="1" stopColor={color} stopOpacity="0" />
        </LinearGradient>
      </Defs>
      <Path d={`${line} L${width},${height} L0,${height} Z`} fill={`url(#spark${id})`} />
      <Path d={line} stroke={color} strokeWidth={2} fill="none" strokeLinejoin="round" />
    </Svg>
  );
}

/** Scales a series into 0–1 for a sparkline, flat-lining a constant series. */
export function normalise(values: number[]): number[] {
  const max = Math.max(...values);
  const min = Math.min(...values);
  if (max === min) return values.map(() => 0.5);
  return values.map((value) => (value - min) / (max - min));
}
