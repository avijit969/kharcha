import { ScrollView, Text, View, useWindowDimensions } from "react-native";
import { Image, type ImageSource } from "expo-image";
import { useCanGoBack, useRouter } from "expo-router";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import Animated, { FadeIn, FadeInDown, useReducedMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/form";
import { AuthHeader } from "@/components/profile/auth-header";
import { Card, Screen, Subtle } from "@/components/ui";

/**
 * The account forms share the welcome screen's brand and artwork treatment.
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
  const canGoBack = useCanGoBack();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const reduced = useReducedMotion();
  const artSize = Math.min(138, Math.max(84, height * 0.17));
  const enter = (index: number) =>
    reduced ? FadeIn.duration(200) : FadeInDown.delay(index * 80).duration(420);

  return (
    <Screen className="light:bg-sunken">
      <AuthHeader
        back={{
          label: canGoBack ? "Back" : "Back to welcome",
          onPress: () => (canGoBack ? router.back() : router.replace("/welcome")),
        }}
      />
      <KeyboardAvoidingView style={{ flex: 1, minHeight: 0 }} behavior="padding">
        <ScrollView
          className="min-h-0 flex-1"
          contentContainerStyle={{
            flexGrow: 1,
            paddingBottom: Math.max(insets.bottom + 12, 24),
            paddingLeft: Math.max(insets.left, 20),
            paddingRight: Math.max(insets.right, 20),
          }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View className="mx-auto w-full max-w-[400px] grow">
            <View className="grow shrink-0 justify-center gap-5 py-4">
              <Animated.View entering={enter(0)} className="items-center gap-1.5 px-2">
                <Image
                  source={image}
                  style={{ width: artSize, height: artSize }}
                  contentFit="contain"
                  accessible={false}
                  accessibilityIgnoresInvertColors
                />
                <Text accessibilityRole="header" className="text-center text-[28px] font-semibold tracking-tight text-foreground">
                  {title}
                </Text>
                <Subtle className="max-w-[300px] text-center light:text-foreground/75">{subtitle}</Subtle>
              </Animated.View>

              <Animated.View entering={enter(1)}>
                <Card className="gap-3">{children}</Card>
              </Animated.View>

              <Animated.View entering={enter(2)} className="gap-2">
                <Subtle className="text-center light:text-foreground/75">{footer.prompt}</Subtle>
                <Button label={footer.action} tone="secondary" raised onPress={footer.onPress} />
              </Animated.View>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}
