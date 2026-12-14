import { createContext, use, useEffect, useState } from "react";
import { Pressable, Text, View, type PressableProps, type ViewProps } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

/** Damped just short of bouncing, so the pill settles in one move. */
const SPRING = { damping: 26, stiffness: 300, mass: 0.8 } as const;

/** How far the pill stretches along its direction of travel while held. */
const STRETCH = 1.08;

type TabBarContextValue = {
  value: string;
  select: (value: string) => void;
};

const TabBarContext = createContext<TabBarContextValue | null>(null);

function useTabBar() {
  const context = use(TabBarContext);
  if (!context) throw new Error("TabBar parts must be rendered inside a <TabBar>.");
  return context;
}

type TabBarProps = Omit<ViewProps, "children"> & {
  /** Every tab's value, in the order they are rendered. */
  values: readonly string[];
  value: string;
  onValueChange: (value: string) => void;
  children: React.ReactNode;
};

/**
 * A floating tab bar whose selection is one pill that slides between tabs.
 * Dragging along the bar hands the pill to the finger: it follows the touch on
 * the UI thread, stretches while travelling, and the screen changes once, on
 * the tab it is released over.
 */
export function TabBar({
  className = "",
  values,
  value,
  onValueChange,
  children,
  ...props
}: TabBarProps) {
  const count = values.length;

  const [hovered, setHovered] = useState<number | null>(null);
  const [pending, setPending] = useState<{ to: string; from: string } | null>(null);
  const [tabWidth, setTabWidth] = useState(0);

  // The tapped tab stays shown until the navigator has actually moved: a heavy first
  // render of the new screen can land after the tap, and the bar must not fall back meanwhile.
  if (pending && value !== pending.from) setPending(null);

  const shown = hovered !== null ? (values[hovered] ?? value) : (pending?.to ?? value);
  const index = Math.max(0, values.indexOf(shown));

  const rowWidth = useSharedValue(0);
  const x = useSharedValue(0);
  const stretch = useSharedValue(1);
  const dragging = useSharedValue(false);
  const hover = useSharedValue(index);
  const target = useSharedValue(index);
  const placed = useSharedValue(false);

  useEffect(() => {
    target.set(index);
  }, [index, target]);

  const select = (next: string) => {
    setPending({ to: next, from: value });
    // Next frame, so the bar repaints before the new screen's render takes the JS thread.
    requestAnimationFrame(() => onValueChange(next));
    setTimeout(() => setPending((was) => (was?.to === next ? null : was)), 4000);
  };

  const finish = (next: number) => {
    setHovered(null);
    const target = values[next];
    if (target !== undefined && target !== value) select(target);
  };

  const pan = Gesture.Pan()
    .activeOffsetX([-6, 6])
    .failOffsetY([-14, 14])
    .onStart(() => {
      x.set((target.get() * rowWidth.get()) / count);
      dragging.set(true);
      hover.set(index);
      stretch.set(withSpring(STRETCH, SPRING));
    })
    .onUpdate((event) => {
      const width = rowWidth.get();
      const tab = width / count;
      x.set(Math.min(Math.max(event.x - tab / 2, 0), width - tab));
      const next = Math.min(count - 1, Math.max(0, Math.floor(event.x / tab)));
      if (next !== hover.get()) {
        hover.set(next);
        scheduleOnRN(setHovered, next);
      }
    })
    .onFinalize(() => {
      if (!dragging.get()) return;
      dragging.set(false);
      stretch.set(withSpring(1, SPRING));
      const next = hover.get();
      target.set(next);
      scheduleOnRN(finish, next);
    });

  const pill = useAnimatedStyle(() => {
    const at = (target.get() * rowWidth.get()) / count;
    return {
      transform: [
        { translateX: dragging.get() ? x.get() : placed.get() ? withSpring(at, SPRING) : at },
        { scaleX: stretch.get() },
      ],
    };
  });

  const context: TabBarContextValue = { value: shown, select };

  return (
    <TabBarContext value={context}>
      <View
        className={`w-full overflow-hidden rounded-full border border-border/60 bg-card/90 ${className}`}
        {...props}
      >
        <GestureDetector gesture={pan}>
          <View
            className="flex-row items-center p-1"
            onLayout={(event) => {
              const width = event.nativeEvent.layout.width - 8;
              rowWidth.set(width);
              setTabWidth(width / count);
              requestAnimationFrame(() => placed.set(true));
            }}
          >
            <Animated.View
              pointerEvents="none"
              style={[pill, { width: tabWidth, opacity: tabWidth ? 1 : 0 }]}
              className="absolute bottom-1 left-1 top-1 rounded-full border border-border/50 bg-foreground/10"
            />
            {children}
          </View>
        </GestureDetector>
      </View>
    </TabBarContext>
  );
}

type TabBarItemProps = Omit<PressableProps, "children"> & {
  value: string;
  label?: string;
  /** Handed the selected state, so the caller can colour its own icon. */
  icon?: (state: { selected: boolean }) => React.ReactNode;
};

export function TabBarItem({ value, label, icon, ...props }: TabBarItemProps) {
  const { value: current, select } = useTabBar();
  const selected = current === value;

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      onPress={() => select(value)}
      className="h-12 flex-1 items-center justify-center gap-1 px-0.5"
      {...props}
    >
      {icon ? icon({ selected }) : null}
      {label ? (
        <Text
          numberOfLines={1}
          className={`text-[10px] font-medium leading-none ${
            selected ? "text-primary" : "text-muted-foreground"
          }`}
        >
          {label}
        </Text>
      ) : null}
    </Pressable>
  );
}
