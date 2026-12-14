import { useEffect, useRef, useState } from "react";
import { Text, View, type TextProps } from "react-native";
import Animated, {
  Easing,
  FadeInDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

import { moneyWhole } from "@/lib/format";

/**
 * The moving parts of the insights screens, ported from Magic Agent: numbers
 * that count up to their value, bars that grow into place and a live dot.
 * Small on purpose, so every screen moves the same way.
 */

export const EASE_OUT = Easing.bezier(0.22, 1, 0.36, 1);

/** A screen's sections arriving one after another. */
export const enter = (index: number) => FadeInDown.delay(60 + index * 70).duration(420).easing(EASE_OUT);

// ------------------------------------------------------------------ numbers

/**
 * Counts from the number on screen to `target`, so a first load counts up from
 * zero and a window switch glides from the old figure to the new one.
 */
export function useCountUp(target: number, duration = 900): number {
  const reduce = useReducedMotion();
  const [value, setValue] = useState(reduce ? target : 0);
  const shown = useRef(reduce ? target : 0);

  useEffect(() => {
    if (reduce) {
      shown.current = target;
      return;
    }
    const from = shown.current;
    const began = Date.now();
    let frame = 0;
    const tick = () => {
      const t = Math.min(1, (Date.now() - began) / duration);
      const eased = 1 - Math.pow(1 - t, 4);
      const next = from + (target - from) * eased;
      shown.current = next;
      setValue(next);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, duration, reduce]);

  return reduce ? target : value;
}

/** A figure that counts up to `value`. Rupees, rounded, unless told otherwise. */
export function AnimatedNumber({
  value,
  format = moneyWhole,
  ...props
}: TextProps & { value: number; format?: (value: number) => string; className?: string }) {
  const shown = useCountUp(value);
  return (
    <Text {...props} style={[{ fontVariant: ["tabular-nums"] }, props.style]}>
      {format(shown)}
    </Text>
  );
}

// ------------------------------------------------------------------- pulse

/** A dot with a ring that swells and fades, for "live" and "new". */
export function PulseDot({ color, size = 8 }: { color: string; size?: number }) {
  const reduce = useReducedMotion();
  const ring = useSharedValue(0);

  useEffect(() => {
    if (reduce) return;
    ring.set(withRepeat(withTiming(1, { duration: 1600, easing: Easing.out(Easing.quad) }), -1, false));
  }, [ring, reduce]);

  const style = useAnimatedStyle(() => ({
    opacity: 0.55 * (1 - ring.value),
    transform: [{ scale: 1 + ring.value * 1.8 }],
  }));

  return (
    <View style={{ width: size, height: size }} className="items-center justify-center">
      <Animated.View
        style={[
          { position: "absolute", width: size, height: size, borderRadius: size / 2, backgroundColor: color },
          style,
        ]}
      />
      <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }} />
    </View>
  );
}

// -------------------------------------------------------------------- bars

/** A bar that grows to `ratio` of its track once it has been measured. */
export function GrowBar({
  ratio,
  color,
  track,
  height = 6,
  delay = 0,
}: {
  ratio: number;
  color: string;
  track?: string;
  height?: number;
  delay?: number;
}) {
  const reduce = useReducedMotion();
  const [width, setWidth] = useState(0);
  const grown = useSharedValue(0);

  useEffect(() => {
    if (!width) return;
    const target = Math.max(0, Math.min(1, ratio)) * width;
    grown.set(reduce ? target : withDelay(delay, withTiming(target, { duration: 700, easing: EASE_OUT })));
  }, [ratio, width, delay, grown, reduce]);

  const style = useAnimatedStyle(() => ({ width: grown.value }));

  return (
    <View
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={{ height, borderRadius: height / 2, backgroundColor: track }}
      className="overflow-hidden"
    >
      <Animated.View style={[{ height, borderRadius: height / 2, backgroundColor: color }, style]} />
    </View>
  );
}
