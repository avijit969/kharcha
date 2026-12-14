import * as Haptics from "expo-haptics";
import { type ReactNode, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  FadeIn,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import Svg, { Defs, Line, LinearGradient, Path, Stop } from "react-native-svg";

import { EASE_OUT, useCountUp } from "@/components/charts/motion";
import { moneyWhole } from "@/lib/format";
import { useThemeColors } from "@/lib/theme";

/**
 * A day-by-day spending curve, ported from Magic Agent's TrendChart.
 *
 * Monotone cubic through the points (so it never overshoots below zero), drawn
 * left to right on first show, morphing between windows, and scrubbable: drag
 * or long-press and the figure above shows the day under the finger, with a
 * selection tick of haptics per day crossed.
 */

export type ChartPoint = { label: string; detail?: string; value: number };

type Pt = { x: number; y: number };
type Segment = { p1: Pt; c1: Pt; c2: Pt; p2: Pt };

const TOP = 14;
const BOTTOM = 6;
const SAMPLES = 48;
const MORPH_MS = 420;

/** "2026-12-14" → "14 Dec", or "Mon, 14 Dec" with `weekday`. */
export function dateKeyLabel(key: string, weekday = false): string {
  return new Date(`${key}T00:00:00Z`).toLocaleDateString("en-IN", {
    ...(weekday ? { weekday: "short" } : {}),
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

/** The backend's zero-filled `daily` series as chart points. */
export function dailyPoints(daily: { date: string; amount: number }[]): ChartPoint[] {
  return daily.map((point) => ({
    label: dateKeyLabel(point.date),
    detail: dateKeyLabel(point.date, true),
    value: point.amount,
  }));
}

function segments(pt: Pt[]): Segment[] {
  const n = pt.length;
  if (n < 2) return [];
  const dx: number[] = [];
  const slope: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    dx[i] = pt[i + 1].x - pt[i].x || 1;
    slope[i] = (pt[i + 1].y - pt[i].y) / dx[i];
  }
  const tangent: number[] = [slope[0]];
  for (let i = 1; i < n - 1; i++) {
    tangent[i] =
      slope[i - 1] * slope[i] <= 0
        ? 0
        : (3 * (dx[i - 1] + dx[i])) / ((2 * dx[i] + dx[i - 1]) / slope[i - 1] + (dx[i] + 2 * dx[i - 1]) / slope[i]);
  }
  tangent[n - 1] = slope[n - 2];
  return pt.slice(0, -1).map((p1, i) => {
    const p2 = pt[i + 1];
    const third = dx[i] / 3;
    return {
      p1,
      p2,
      c1: { x: p1.x + third, y: p1.y + tangent[i] * third },
      c2: { x: p2.x - third, y: p2.y - tangent[i + 1] * third },
    };
  });
}

function trace(segs: Segment[]): string {
  if (segs.length === 0) return "";
  let d = `M${segs[0].p1.x.toFixed(2)},${segs[0].p1.y.toFixed(2)}`;
  for (const g of segs) {
    d += ` C${g.c1.x.toFixed(2)},${g.c1.y.toFixed(2)} ${g.c2.x.toFixed(2)},${g.c2.y.toFixed(2)} ${g.p2.x.toFixed(2)},${g.p2.y.toFixed(2)}`;
  }
  return d;
}

/** The drawn cubic at a fractional index, so the dot rides the curve rather than the chord. */
function pointAt(segs: Segment[], u: number): Pt {
  const i = Math.min(segs.length - 1, Math.max(0, Math.floor(u)));
  const g = segs[i];
  const t = Math.min(1, Math.max(0, u - i));
  const m = 1 - t;
  return {
    x: m ** 3 * g.p1.x + 3 * m * m * t * g.c1.x + 3 * m * t * t * g.c2.x + t ** 3 * g.p2.x,
    y: m ** 3 * g.p1.y + 3 * m * m * t * g.c1.y + 3 * m * t * t * g.c2.y + t ** 3 * g.p2.y,
  };
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function TrendChart({
  points,
  title,
  value,
  format = moneyWhole,
  height = 150,
  axis = true,
  aside,
  onScrub,
}: {
  points: ChartPoint[];
  /** What the figure is, when nothing is being scrubbed. */
  title: string;
  /** The figure at rest; a scrub shows the day under the finger instead. */
  value: number;
  format?: (value: number) => string;
  height?: number;
  axis?: boolean;
  aside?: ReactNode;
  onScrub?: (index: number | null) => void;
}) {
  const colors = useThemeColors();
  const reduce = useReducedMotion();
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const [width, setWidth] = useState(0);
  const [scrub, setScrub] = useState<number | null>(null);
  const reveal = useSharedValue(0);

  const values = points.length === 1 ? [points[0].value, points[0].value] : points.map((p) => p.value);
  const n = values.length;
  const last = n - 1;
  const max = Math.max(1, ...values) * 1.12;
  const plot = height - TOP - BOTTOM;

  const segs =
    width && n > 1
      ? segments(values.map((v, i) => ({ x: (i / last) * width, y: TOP + (1 - v / max) * plot })))
      : [];
  const goal = segs.length ? Array.from({ length: SAMPLES }, (_, i) => pointAt(segs, (i / (SAMPLES - 1)) * last)) : [];

  const key = values.join(",");
  const [morph, setMorph] = useState<{ from: Pt[]; m: number } | null>(null);
  const onScreen = useRef<{ width: number; pts: Pt[] } | null>(null);
  const seenKey = useRef(key);

  useLayoutEffect(() => {
    if (seenKey.current === key) return;
    seenKey.current = key;
    const was = onScreen.current;
    if (reduce || !was || was.width !== width || !was.pts.length) return;
    const fromPts = was.pts;
    let t0 = 0;
    let raf = 0;
    const tick = (now: number) => {
      t0 ||= now;
      const t = Math.min(1, (now - t0) / MORPH_MS);
      setMorph(t < 1 ? { from: fromPts, m: 1 - (1 - t) ** 4 } : null);
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    setMorph({ from: fromPts, m: 0 });
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      setMorph(null);
    };
  }, [key, width, reduce]);

  const morphing = !!morph && scrub === null && morph.from.length === goal.length;
  const shown = morphing
    ? goal.map((p, i) => ({ x: mix(morph.from[i].x, p.x, morph.m), y: mix(morph.from[i].y, p.y, morph.m) }))
    : goal;

  useLayoutEffect(() => {
    onScreen.current = { width, pts: shown };
  });

  useEffect(() => {
    if (!width) return;
    if (reduce) {
      reveal.set(width);
      return;
    }
    reveal.set(0);
    reveal.set(withTiming(width, { duration: 1100, easing: EASE_OUT }));
  }, [width, reveal, reduce]);

  const revealStyle = useAnimatedStyle(() => ({ width: reveal.value }));

  const line = morphing ? trace(segments(shown)) : trace(segs);
  const area = line ? `${line} L${width},${height} L0,${height} Z` : "";

  const pick = (x: number | null) => {
    if (x === null || !width || points.length === 0) {
      setScrub(null);
      onScrub?.(null);
      return;
    }
    const u = clamp(x / width, 0, 1) * last;
    const i = Math.min(points.length - 1, Math.round(u));
    const was = scrub === null ? -1 : Math.min(points.length - 1, Math.round(scrub));
    setScrub(u);
    if (i !== was) {
      void Haptics.selectionAsync().catch(() => {});
      onScrub?.(i);
    }
  };

  const pan = Gesture.Pan()
    .runOnJS(true)
    .activeOffsetX([-4, 4])
    .failOffsetY([-14, 14])
    .onStart((event) => pick(event.x))
    .onUpdate((event) => pick(event.x))
    .onFinalize(() => pick(null));
  const press = Gesture.LongPress()
    .runOnJS(true)
    .minDuration(120)
    .onStart((event) => pick(event.x))
    .onFinalize(() => pick(null));
  const gesture = Gesture.Race(pan, press);

  const dot = segs.length ? (scrub !== null ? pointAt(segs, scrub) : shown[shown.length - 1]) : null;

  const index = scrub === null ? null : Math.min(points.length - 1, Math.round(scrub));
  const counted = useCountUp(value);
  const figure = index === null ? counted : points[index].value;
  const label = index === null ? title : (points[index].detail ?? points[index].label);
  const stroke = colors.series;

  return (
    <View className="gap-4">
      <View className="flex-row items-start justify-between gap-3">
        <View className="min-w-0 flex-1 gap-1">
          <Text numberOfLines={1} className="text-[12.5px] font-medium text-muted-foreground">
            {label}
          </Text>
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            style={{ fontVariant: ["tabular-nums"] }}
            className="text-[34px] font-bold tracking-tighter text-foreground"
          >
            {format(figure)}
          </Text>
        </View>
        {aside}
      </View>

      <View>
        <GestureDetector gesture={gesture}>
          <View
            onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
            style={{ height }}
            accessibilityRole="image"
            accessibilityLabel={`${title}: ${format(value)}`}
          >
            {segs.length ? (
              <>
                <Svg width={width} height={height}>
                  {[0.33, 0.66].map((fraction) => (
                    <Line
                      key={fraction}
                      x1={0}
                      x2={width}
                      y1={TOP + plot * fraction}
                      y2={TOP + plot * fraction}
                      stroke={colors.grid}
                      strokeDasharray="3 5"
                    />
                  ))}
                  <Line x1={0} x2={width} y1={height - 0.5} y2={height - 0.5} stroke={colors.border} />
                </Svg>

                <Animated.View
                  pointerEvents="none"
                  style={[{ position: "absolute", left: 0, top: 0, height, overflow: "hidden" }, revealStyle]}
                >
                  <Svg width={width} height={height}>
                    <Defs>
                      <LinearGradient id={`fill${id}`} x1="0" y1="0" x2="0" y2="1">
                        <Stop offset="0" stopColor={stroke} stopOpacity={0.28} />
                        <Stop offset="0.7" stopColor={stroke} stopOpacity={0.05} />
                        <Stop offset="1" stopColor={stroke} stopOpacity={0} />
                      </LinearGradient>
                    </Defs>
                    <Path d={area} fill={`url(#fill${id})`} />
                    <Path d={line} stroke={stroke} strokeWidth={2.5} fill="none" strokeLinecap="round" />
                  </Svg>
                </Animated.View>

                {scrub !== null && dot ? (
                  <View
                    pointerEvents="none"
                    style={{
                      position: "absolute",
                      left: dot.x - 0.5,
                      top: TOP - 6,
                      bottom: 0,
                      width: 1,
                      backgroundColor: stroke,
                      opacity: 0.45,
                    }}
                  />
                ) : null}

                {dot ? (
                  <Animated.View
                    entering={reduce ? undefined : FadeIn.delay(900).duration(240)}
                    pointerEvents="none"
                    style={{
                      position: "absolute",
                      left: dot.x - 7,
                      top: dot.y - 7,
                      width: 14,
                      height: 14,
                      borderRadius: 7,
                      borderWidth: 3,
                      borderColor: stroke,
                      backgroundColor: colors.card,
                    }}
                  />
                ) : null}
              </>
            ) : null}
          </View>
        </GestureDetector>

        {axis && points.length > 1 ? (
          <View className="mt-2 flex-row justify-between">
            {[0, Math.floor((points.length - 1) / 2), points.length - 1].map((i, position) => (
              <Text
                key={position}
                className="text-[10.5px] text-muted-foreground"
                style={{ textAlign: position === 0 ? "left" : position === 2 ? "right" : "center" }}
              >
                {points[i].label}
              </Text>
            ))}
          </View>
        ) : null}
      </View>
    </View>
  );
}
