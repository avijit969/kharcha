import { forwardRef, useCallback, useEffect, useRef, useState } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type PressableProps,
  type ScrollViewProps,
  type ViewProps,
} from "react-native";
import Animated, {
  Easing,
  LinearTransition,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useThemeColors } from "@/lib/theme";

/**
 * The primitives every screen is built from.
 *
 * Deliberately small: a surface, a label, a chip, a segmented control and one
 * pressable that reacts to touch. Anything more specific belongs to the screen
 * that needs it.
 */

const SPRING = { damping: 18, stiffness: 220, mass: 0.6 } as const;

// ------------------------------------------------------------------ surfaces

export function Card({ className = "", ...props }: ViewProps & { className?: string }) {
  return (
    <View
      className={`rounded-3xl border border-border bg-card p-4 ${className}`}
      {...props}
    />
  );
}

/**
 * Fills the screen and paints the ground, so no screen has to remember to.
 *
 * min-h-0 as well as flex-1: this sits between the navigator's screen
 * container and a ScrollView, and a flex item that cannot shrink below its
 * content passes an unbounded height straight down to the scroller.
 */
export function Screen({
  className = "",
  ...props
}: ViewProps & { className?: string }) {
  return (
    <View className={`min-h-0 flex-1 bg-background ${className}`} {...props} />
  );
}

// -------------------------------------------------------------------- typography

export function Title({ children }: { children: React.ReactNode }) {
  return (
    <Text className="text-2xl font-semibold tracking-tight text-foreground">
      {children}
    </Text>
  );
}

export function Subtle({
  children,
  className = "",
  numberOfLines,
}: {
  children: React.ReactNode;
  className?: string;
  /** Truncates. Secondary text is the text most often worth clamping. */
  numberOfLines?: number;
}) {
  return (
    <Text
      numberOfLines={numberOfLines}
      className={`text-[13px] text-muted-foreground ${className}`}
    >
      {children}
    </Text>
  );
}

export function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <Text className="mb-2 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
      {children}
    </Text>
  );
}

// -------------------------------------------------------------------- badges

type BadgeTone = "default" | "primary" | "muted" | "destructive" | "outline";

const BADGE_TONES: Record<BadgeTone, string> = {
  default: "bg-secondary",
  primary: "bg-primary",
  muted: "bg-muted",
  destructive: "bg-destructive",
  outline: "border border-border",
};

const BADGE_TEXT: Record<BadgeTone, string> = {
  default: "text-secondary-foreground",
  primary: "text-primary-foreground",
  muted: "text-muted-foreground",
  destructive: "text-background",
  outline: "text-muted-foreground",
};

export function Badge({
  children,
  tone = "default",
}: {
  children: React.ReactNode;
  tone?: BadgeTone;
}) {
  return (
    <View className={`rounded-full px-2 py-0.5 ${BADGE_TONES[tone]}`}>
      <Text className={`text-[10px] font-semibold ${BADGE_TEXT[tone]}`}>
        {children}
      </Text>
    </View>
  );
}

/** A round monogram, for contacts and agents with no photo. */
export function Avatar({
  name,
  size = 44,
  tone = "muted",
}: {
  name: string;
  size?: number;
  tone?: "muted" | "primary";
}) {
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <View
      style={{ width: size, height: size, borderRadius: size / 2 }}
      className={`items-center justify-center ${
        tone === "primary" ? "bg-primary" : "bg-muted"
      }`}
    >
      <Text
        style={{ fontSize: size * 0.34 }}
        className={`font-semibold ${
          tone === "primary" ? "text-primary-foreground" : "text-foreground"
        }`}
      >
        {initials}
      </Text>
    </View>
  );
}

// ------------------------------------------------------------------ pressable

/**
 * A pressable that dips slightly under the finger.
 *
 * On a spring rather than a timing curve, because a press can be released
 * before the animation finishes and a spring handles the interruption without
 * a visible jump back.
 *
 * Note where the classes land: `className` goes on the Pressable, and the
 * animated wrapper around it is what the parent actually lays out. So a layout
 * class meant for the parent's flexbox — `flex-1` in a row, say — has to go on
 * `containerClassName`, or it lands a level too deep and the item sizes to its
 * own content instead.
 */
export const Tappable = forwardRef<
  React.ComponentRef<typeof Pressable>,
  PressableProps & {
    className?: string;
    /** Layout for the animated wrapper — what the parent lays out. */
    containerClassName?: string;
    pressDepth?: number;
    children?: React.ReactNode;
  }
>(function Tappable(
  { className = "", containerClassName = "", pressDepth = 0, children, ...props },
  ref
) {
  const press = useSharedValue(0);
  const style = useAnimatedStyle(() => ({
    transform: pressDepth ? [{ translateY: press.get() * pressDepth }] : [{ scale: 1 - press.get() * 0.03 }],
  }));

  return (
    <Animated.View style={style} className={containerClassName}>
      <Pressable
        ref={ref}
        className={className}
        onPressIn={() => {
          press.set(withSpring(1, SPRING));
        }}
        onPressOut={() => {
          press.set(withSpring(0, SPRING));
        }}
        {...props}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
});

// ---------------------------------------------------------- segmented control

/**
 * A switch between a few options, in equal slots. Options too wide for an equal
 * slot take their own width and the track scrolls.
 *
 * The selected pill is one absolutely-positioned view that glides between
 * slots, rather than a background on each option. Three views fading in and
 * out cross-dissolve; one view moving reads as a single object, which is what
 * makes it feel native.
 *
 * Its place is an ordinary style, from the measured slot, and a layout
 * transition does the gliding. It used to live only in shared values, and a
 * tab screen that Android detached and re-attached came back with the pill's
 * animated style gone — no highlight on the selected option.
 */
const PILL_MOVE = LinearTransition.duration(260).easing(Easing.bezier(0.22, 1, 0.36, 1));

const PILL_INSET = 2;

/** A small segmented control for a card's or a header's top-right corner. */
export function PillTabs<T extends string>({
  options,
  value,
  onChange,
  tabWidth = 38,
}: {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (next: T) => void;
  tabWidth?: number;
}) {
  const colors = useThemeColors();
  const reduce = useReducedMotion();
  const index = Math.max(0, options.findIndex((option) => option.value === value));
  const x = useSharedValue(index * tabWidth);

  useEffect(() => {
    const target = index * tabWidth;
    x.set(reduce ? target : withSpring(target, { damping: 20, stiffness: 240, mass: 0.7 }));
  }, [index, tabWidth, x, reduce]);

  const pill = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  return (
    <View accessibilityRole="tablist" style={{ padding: PILL_INSET }} className="h-7 flex-row rounded-full bg-muted">
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: "absolute",
            top: PILL_INSET,
            bottom: PILL_INSET,
            left: PILL_INSET,
            width: tabWidth,
            borderRadius: 999,
            backgroundColor: colors.card,
          },
          pill,
        ]}
      />
      {options.map((option, i) => {
        const selected = i === index;
        return (
          <Pressable
            key={option.value}
            onPress={() => {
              if (!selected) onChange(option.value);
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            style={{ width: tabWidth }}
            className="items-center justify-center"
          >
            <Text
              numberOfLines={1}
              style={{ color: selected ? colors.foreground : colors.mutedForeground }}
              className="text-[11px] font-semibold"
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly { value: T; label: string; dot?: boolean }[];
  value: T;
  onChange: (next: T) => void;
}) {
  const index = Math.max(
    0,
    options.findIndex((option) => option.value === value)
  );
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [track, setTrack] = useState(0);
  const [content, setContent] = useState(0);
  const [slots, setSlots] = useState<{ x: number; width: number }[]>([]);

  const slot = slots[index];
  const scrolls = content > track + 1;

  useEffect(() => {
    if (slot && scrolls) {
      scroller.current?.scrollTo({
        x: Math.min(Math.max(slot.x + slot.width / 2 - track / 2, 0), content - track),
        animated: true,
      });
    }
  }, [content, scrolls, slot, track]);

  return (
    <View
      className="h-11 overflow-hidden rounded-full bg-muted"
      onLayout={(event) => setTrack(event.nativeEvent.layout.width)}
    >
      <ScrollView
        ref={scroller}
        horizontal
        scrollEnabled={scrolls}
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={(contentWidth) => setContent(contentWidth)}
        contentContainerClassName="p-1"
      >
        {/* Not drawn until the slot is measured, so it appears in place
            instead of sliding in from the left edge. */}
        {slot && slot.width > 0 ? (
          <Animated.View
            layout={PILL_MOVE}
            style={{ left: slot.x, width: slot.width }}
            className="absolute top-1 bottom-1 rounded-full bg-card"
          />
        ) : null}
        {options.map((option, position) => {
          const active = option.value === value;
          return (
            <Pressable
              key={option.value}
              onPress={() => onChange(option.value)}
              onLayout={(event) => {
                const layout = { x: event.nativeEvent.layout.x, width: event.nativeEvent.layout.width };
                // A hidden tab can lay out at zero width; keep the last real slot.
                if (layout.width === 0) return;
                setSlots((previous) => {
                  const next = [...previous];
                  next[position] = layout;
                  return next;
                });
              }}
              style={{ minWidth: Math.max(0, track - 8) / options.length }}
              className="flex-row items-center justify-center gap-1.5 px-3"
              accessibilityRole="tab"
              aria-selected={active}
            >
              <Text
                numberOfLines={1}
                className={`text-[13px] font-medium ${
                  active ? "text-foreground" : "text-muted-foreground"
                }`}
              >
                {option.label}
              </Text>
              {option.dot ? <View className="size-2 rounded-full bg-destructive" /> : null}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

// ------------------------------------------------------------------ list rows

export function Row({
  className = "",
  ...props
}: ViewProps & { className?: string }) {
  return (
    <View
      className={`flex-row items-center gap-3 border-b border-border px-4 py-3 ${className}`}
      {...props}
    />
  );
}

export function Divider() {
  return <View className="h-px bg-border" />;
}

// ------------------------------------------------------------ scrollable screen

const END_THRESHOLD = 600;

/**
 * Scroll props that call `onEndReached` near the bottom, and again whenever it
 * changes while the bottom is still in view, so a page that did not fill the
 * screen loads the next.
 */
export function useEndReached(
  onEndReached: (() => void) | undefined,
  props: Pick<ScrollViewProps, "onScroll" | "onLayout" | "onContentSizeChange" | "scrollEventThrottle"> = {}
) {
  const metrics = useRef({ layout: 0, offset: 0, content: 0 });
  const nearEnd = useCallback(() => {
    const { layout, offset, content } = metrics.current;
    if (layout > 0 && layout + offset >= content - END_THRESHOLD) onEndReached?.();
  }, [onEndReached]);

  useEffect(nearEnd, [nearEnd]);

  if (!onEndReached) return {};
  return {
    scrollEventThrottle: props.scrollEventThrottle ?? 100,
    onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      props.onScroll?.(event);
      const { layoutMeasurement, contentOffset, contentSize } = event.nativeEvent;
      metrics.current = {
        layout: layoutMeasurement.height,
        offset: contentOffset.y,
        content: contentSize.height,
      };
      nearEnd();
    },
    onLayout: (event: LayoutChangeEvent) => {
      props.onLayout?.(event);
      metrics.current.layout = event.nativeEvent.layout.height;
      nearEnd();
    },
    onContentSizeChange: (width: number, height: number) => {
      props.onContentSizeChange?.(width, height);
      metrics.current.content = height;
      nearEnd();
    },
  };
}

/**
 * The scroll view every tab screen uses.
 *
 * `min-h-0` is the whole point of this existing. A flex item's min-height
 * defaults to `auto`, which means it cannot shrink below its own content — so a
 * ScrollView inside a flex-1 parent grows to the full height of its children
 * instead of being bounded by the screen. It then has nothing to overflow, so
 * it never scrolls, and on web the excess is simply clipped by the root's
 * `body { overflow: hidden }`. One missing class, and the whole app looks
 * frozen.
 *
 * The safe-area top and the room under the floating tab bar live here too, so
 * no screen has to remember either.
 */
export function ScreenScroll({
  contentClassName = "",
  onEndReached,
  children,
  ...props
}: ScrollViewProps & { contentClassName?: string; onEndReached?: () => void }) {
  const insets = useSafeAreaInsets();

  const colors = useThemeColors();

  const ends = useEndReached(onEndReached, props);

  if (Platform.OS === "ios") {
    return (
      <>
        <ScrollView
          {...props}
          {...ends}
          className="min-h-0 flex-1"
          contentInsetAdjustmentBehavior="automatic"
          contentContainerStyle={{ paddingTop: 8, paddingBottom: 16 }}
          contentContainerClassName={contentClassName}
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
        <LinearGradient
          pointerEvents="none"
          colors={[colors.background, `${colors.background}00`]}
          locations={[0.6, 1]}
          style={{ position: "absolute", top: 0, left: 0, right: 0, height: insets.top + 16 }}
        />
      </>
    );
  }

  return (
    <ScrollView
      {...props}
      {...ends}
      className="min-h-0 flex-1"
      contentContainerStyle={{
        paddingTop: insets.top + 8,
        paddingBottom: 108,
      }}
      contentContainerClassName={contentClassName}
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  );
}
