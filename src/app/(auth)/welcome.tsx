import { useEffect, useState } from "react";
import { AppState, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { Image } from "expo-image";
import { useIsFocused, useRouter } from "expo-router";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  cancelAnimation,
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";

import { Button } from "@/components/form";
import { Icon } from "@/components/icons";
import { AuthHeader } from "@/components/profile/auth-header";
import { Screen, Subtle, Tappable } from "@/components/ui";
import { useThemeColors } from "@/lib/theme";

const SLIDES = [
  {
    value: "track",
    label: "Track",
    lead: "Keep the",
    highlight: "hisab",
    title: "together.",
    icon: "receipt",
    description: "Log shared expenses and see who paid, all in one khata.",
    art: require("@/assets/images/onboarding-track.webp"),
  },
  {
    value: "split",
    label: "Split",
    lead: "Split",
    highlight: "the bill",
    title: "evenly with friends.",
    icon: "group",
    description: "Pick who’s in and Kharcha calculates each person’s share.",
    art: require("@/assets/images/onboarding-split.webp"),
  },
  {
    value: "settle",
    label: "Settle",
    lead: "See",
    highlight: "what’s owed",
    title: "and settle up.",
    icon: "settle",
    description: "See who owes whom and record repayments as they happen.",
    art: require("@/assets/images/onboarding-settle.webp"),
  },
] as const;

const SLIDE_COUNT = SLIDES.length;
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
const SLIDE_TIMING = { duration: 400, easing: EASE_OUT };
const SLIDE_INTERVAL = 4500;
const ART_REVEAL = FadeInDown.duration(280).easing(EASE_OUT).withInitialValues({
  opacity: 0,
  transform: [{ translateY: 12 }],
});
const TEXT_REVEAL = FadeIn.duration(180).easing(EASE_OUT);
const HEADLINE = "text-center text-[30px] font-semibold leading-[36px] tracking-tight";

function SlideArt({ source, index, size, position }: {
  source: number;
  index: number;
  size: number;
  position: SharedValue<number>;
}) {
  const style = useAnimatedStyle(() => {
    const offset = index - position.get();
    // Wrap illustrations once they are outside the visible area so every advance moves forward.
    const distance = offset - Math.round(offset / SLIDE_COUNT) * SLIDE_COUNT;
    return { transform: [{ translateX: distance * size }] };
  });

  return (
    <Animated.View pointerEvents="none" className="absolute inset-0" style={style}>
      <Image
        source={source}
        style={{ width: "100%", height: "100%" }}
        contentFit="contain"
        accessible={false}
        accessibilityIgnoresInvertColors
        draggable={false}
      />
    </Animated.View>
  );
}

export default function WelcomeScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const { height, width } = useWindowDimensions();
  const reduced = useReducedMotion();
  const focused = useIsFocused();
  const [foreground, setForeground] = useState(AppState.currentState === "active" || AppState.currentState == null);
  const [paused, setPaused] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [page, setPage] = useState(0);
  const activeIndex = ((page % SLIDE_COUNT) + SLIDE_COUNT) % SLIDE_COUNT;
  const slide = SLIDES[activeIndex];
  const position = useSharedValue(0);
  const dragOrigin = useSharedValue(0);
  const playing = !paused && !reduced;
  const compact = height < 680;
  const artSize = Math.max(1, Math.min(344, width - 64, height * (compact ? 0.29 : 0.405)));

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => setForeground(state === "active"));
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!playing || !focused || !foreground || dragging) return;
    const timer = setTimeout(() => setPage((current) => current + 1), SLIDE_INTERVAL);
    return () => clearTimeout(timer);
  }, [dragging, focused, foreground, page, playing]);

  useEffect(() => {
    position.set(reduced ? page : withTiming(page, SLIDE_TIMING));
  }, [page, position, reduced]);

  function movePage(direction: number) {
    setPage((current) => current + direction);
  }

  function selectPage(index: number) {
    const distance = index - activeIndex;
    movePage(Math.abs(distance) <= 1 ? distance : distance - Math.sign(distance) * SLIDE_COUNT);
  }

  const swipe = Gesture.Pan()
    .activeOffsetX([-12, 12])
    .failOffsetY([-12, 12])
    .onStart(() => {
      if (!reduced) {
        cancelAnimation(position);
        dragOrigin.set(position.get());
      }
      scheduleOnRN(setDragging, true);
    })
    .onUpdate(({ translationX }) => {
      if (!reduced) {
        const distance = Math.max(-1, Math.min(1, translationX / artSize));
        position.set(dragOrigin.get() - distance);
      }
    })
    .onEnd(({ translationX, velocityX }, success) => {
      const projectedDistance = translationX + velocityX * 0.12;
      if (success && Math.abs(projectedDistance) >= 50) {
        scheduleOnRN(movePage, projectedDistance < 0 ? 1 : -1);
      } else if (!reduced) {
        position.set(withTiming(page, SLIDE_TIMING));
      }
      scheduleOnRN(setDragging, false);
    });

  return (
    <Screen className="light:bg-sunken">
      <AuthHeader topSpacing={compact ? 16 : 44} />
      <ScrollView
        className="min-h-0 flex-1"
        contentContainerStyle={{
          flexGrow: 1,
          paddingBottom: Math.max(insets.bottom + 12, compact ? 24 : 44),
          paddingLeft: Math.max(insets.left, 20),
          paddingRight: Math.max(insets.right, 20),
        }}
        showsVerticalScrollIndicator={false}
      >
        <View className="mx-auto w-full max-w-[360px] flex-1">
          <View className="grow shrink-0 items-center justify-center py-2">
            <GestureDetector gesture={swipe} touchAction="pan-y">
              <View collapsable={false} className="overflow-hidden" style={{ width: artSize, height: artSize }}>
                <Animated.View entering={reduced ? TEXT_REVEAL : ART_REVEAL} className="flex-1" pointerEvents="none">
                  {SLIDES.map((item, index) => (
                    <SlideArt key={item.value} source={item.art} index={index} size={artSize} position={position} />
                  ))}
                </Animated.View>
              </View>
            </GestureDetector>

            <View className="flex-row items-center">
              <View className="flex-row" accessibilityRole="tablist" accessibilityLabel="Onboarding pages">
                {SLIDES.map((item, index) => (
                  <Tappable
                    key={item.value}
                    className="size-11 items-center justify-center"
                    accessibilityRole="tab"
                    accessibilityLabel={item.label}
                    aria-selected={activeIndex === index}
                    onPress={() => selectPage(index)}
                  >
                    <View className={`h-1.5 rounded-full ${activeIndex === index ? "w-5 bg-primary" : "w-1.5 bg-muted-foreground/45"}`} />
                  </Tappable>
                ))}
              </View>
              {!reduced && (
                <Tappable
                  className="size-11 items-center justify-center"
                  accessibilityRole="button"
                  accessibilityLabel={paused ? "Play slideshow" : "Pause slideshow"}
                  onPress={() => setPaused((value) => !value)}
                >
                  <View className="size-6 items-center justify-center rounded-full border border-border">
                    <Icon name={paused ? "play" : "pause"} size={11} color={colors.mutedForeground} />
                  </View>
                </Tappable>
              )}
            </View>
          </View>

          <View className={compact ? "gap-5" : "gap-8"}>
            <View aria-live={playing ? "off" : "polite"}>
              <Animated.View key={slide.value} entering={TEXT_REVEAL} className="items-center gap-2 px-2">
                <View
                  accessible
                  accessibilityRole="header"
                  accessibilityLabel={`${slide.lead} ${slide.highlight} ${slide.title}`}
                  className="items-center gap-0.5"
                >
                  <View className="flex-row flex-wrap items-center justify-center gap-x-2">
                    <Text className={`${HEADLINE} text-foreground`}>{slide.lead}</Text>
                    <View className="max-w-full flex-row items-center gap-2 rounded-xl bg-primary/15 px-2.5">
                      <Text className={`${HEADLINE} shrink text-accent-foreground dark:text-primary`}>
                        {slide.highlight}
                      </Text>
                      <Icon name={slide.icon} size={19} color={colors.primary} />
                    </View>
                  </View>
                  <Text className={`${HEADLINE} text-foreground`}>{slide.title}</Text>
                </View>
                <Subtle className="min-h-10 max-w-[300px] text-center text-[14px] leading-5 light:text-foreground/75">
                  {slide.description}
                </Subtle>
              </Animated.View>
            </View>
            <View className="gap-2.5">
              <Button
                label="Get started"
                tone="contrast"
                raised
                onPress={() => router.push("/signup")}
              />
              <Button
                label="Sign in"
                tone="secondary"
                raised
                onPress={() => router.push("/login")}
              />
            </View>
          </View>
        </View>
      </ScrollView>
    </Screen>
  );
}
