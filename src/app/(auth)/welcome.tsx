import { Text, View, useWindowDimensions } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import Animated, { FadeIn, FadeInDown, useReducedMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/form";
import { Screen, Subtle, Tappable } from "@/components/ui";
import { useThemeColors } from "@/lib/theme";

/**
 * The first screen a signed-out person sees: the illustration, the brand
 * line, and the two ways in.
 */
export default function WelcomeScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const reduced = useReducedMotion();

  const enter = (index: number) =>
    reduced ? FadeIn.duration(200) : FadeInDown.delay(60 + index * 70).duration(420);

  // Big on a tall phone, still leaving the copy and buttons room on a small one.
  const art = Math.min(width * 0.82, height * 0.42, 380);

  return (
    <Screen style={{ paddingTop: insets.top, paddingBottom: Math.max(insets.bottom, 16) + 8 }}>
      {/* A soft orange glow behind the illustration. */}
      <LinearGradient
        pointerEvents="none"
        colors={[`${colors.primary}33`, `${colors.primary}14`, `${colors.background}00`]}
        locations={[0, 0.45, 1]}
        style={{ position: "absolute", top: 0, left: 0, right: 0, height: height * 0.6 }}
      />

      <View className="min-h-0 flex-1 items-center justify-center px-6">
        <Animated.View entering={enter(0)}>
          <Image
            source={require("@/assets/images/welcome_illustration.png")}
            style={{ width: art, height: art }}
            contentFit="contain"
            transition={400}
            accessibilityIgnoresInvertColors
          />
        </Animated.View>
      </View>

      <View className="gap-7 px-6">
        <Animated.View entering={enter(1)} className="items-center gap-3">
          <Text className="text-center text-[34px] font-extrabold leading-[42px] tracking-tight text-foreground">
            Tuma Paisa,{"\n"}Tuma <Text className="text-primary">Control</Text>
          </Text>
          <Subtle className="text-center text-[14.5px] leading-[22px]">
            Manage costs, track daily expenses, and save for the future.{"\n"}
            <Text className="font-bold text-primary">Hisab Rakhiba Ta?</Text>
          </Subtle>
        </Animated.View>

        <Animated.View entering={enter(2)} className="gap-4">
          <Button label="Chalo Start Kariba" onPress={() => router.push("/login")} />
          <View className="flex-row items-center justify-center gap-1">
            <Subtle className="text-[13.5px]">New here?</Subtle>
            <Tappable onPress={() => router.push("/signup")} accessibilityRole="link" hitSlop={10}>
              <Text className="text-[13.5px] font-semibold text-primary">Create an account</Text>
            </Tappable>
          </View>
        </Animated.View>
      </View>
    </Screen>
  );
}
