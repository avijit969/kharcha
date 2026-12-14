import { ScrollView, Text, View } from "react-native";
import { Image, type ImageSource } from "expo-image";
import { useRouter } from "expo-router";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import Animated, { FadeIn, FadeInDown, useReducedMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { IconButton } from "@/components/form";
import { Screen, Subtle, Tappable } from "@/components/ui";

/**
 * The frame the login and sign-up screens share, after Magic Agent's login:
 * centred, an illustration over a title and subtitle, the form, and a text
 * link to the other screen underneath. The keyboard pushes it up rather than
 * covering the fields.
 */
export function AuthShell({
  image,
  title,
  subtitle,
  footer,
  children,
}: {
  image: ImageSource | number;
  title: string;
  subtitle: string;
  footer: { prompt: string; action: string; onPress: () => void };
  children: React.ReactNode;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const enter = (index: number) =>
    reduced ? FadeIn.duration(200) : FadeInDown.delay(index * 80).duration(420);

  return (
    <Screen>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <ScrollView
          className="min-h-0 flex-1"
          contentContainerClassName="grow justify-center gap-6 px-6"
          contentContainerStyle={{ paddingTop: insets.top + 56, paddingBottom: Math.max(insets.bottom, 16) + 24 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Animated.View entering={enter(0)} className="items-center gap-3">
            <Image
              source={image}
              style={{ width: 168, height: 168 }}
              contentFit="contain"
              transition={300}
              accessibilityIgnoresInvertColors
            />
            <Text className="text-center text-2xl font-semibold tracking-tight text-foreground">{title}</Text>
            <Subtle className="text-center">{subtitle}</Subtle>
          </Animated.View>

          <Animated.View entering={enter(1)} className="gap-3">
            {children}
          </Animated.View>

          <Animated.View entering={enter(2)} className="flex-row items-center justify-center gap-1">
            <Subtle className="text-[13.5px]">{footer.prompt}</Subtle>
            <Tappable onPress={footer.onPress} accessibilityRole="link" hitSlop={10}>
              <Text className="text-[13.5px] font-semibold text-primary">{footer.action}</Text>
            </Tappable>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Back to the welcome screen, when there is one to go back to. */}
      {router.canGoBack() ? (
        <View style={{ position: "absolute", top: insets.top + 8, left: 16 }}>
          <IconButton icon="back" label="Back" onPress={() => router.back()} />
        </View>
      ) : null}
    </Screen>
  );
}
