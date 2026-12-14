import { useEffect } from "react";
import { Platform, View } from "react-native";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { BottomSheetModalProvider } from "@gorhom/bottom-sheet";
import { useConvexAuth } from "convex/react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useUniwind } from "uniwind";

import { applyStoredAppearance } from "@/lib/appearance";
import { ConvexProviders, queryClient } from "@/lib/convex";
import { useThemeColors } from "@/lib/theme";

import "../global.css";

void SplashScreen.preventAutoHideAsync();

/** iOS hands pushed screens' headers to the native stack (see nav-header.ios.tsx). */
const NATIVE_HEADER = { headerShown: Platform.OS === "ios", title: "" };
const PUSHED = { ...NATIVE_HEADER, animation: "slide_from_right" } as const;

/**
 * Decides which half of the app exists.
 *
 * Stack.Protected rather than redirects: the moment a sign-in lands (or a
 * session ends) the guarded screens swap in the same render, so no screen
 * ever navigates on its own after signing in or out.
 */
function Routes() {
  const { isLoading, isAuthenticated } = useConvexAuth();
  const colors = useThemeColors();

  useEffect(() => {
    if (!isLoading) void SplashScreen.hideAsync();
  }, [isLoading]);

  // The cache is memory only; a different person may sign in next.
  useEffect(() => {
    if (!isLoading && !isAuthenticated) queryClient.clear();
  }, [isLoading, isAuthenticated]);

  if (isLoading) return <View className="flex-1 bg-background" />;

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        headerBackButtonDisplayMode: "minimal",
        headerStyle: { backgroundColor: colors.card },
        headerTintColor: colors.primary,
        headerTitleStyle: { color: colors.foreground },
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Protected guard={isAuthenticated}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="khata/[id]/index" options={PUSHED} />
        <Stack.Screen name="khata/[id]/kharchas" options={PUSHED} />
        <Stack.Screen name="khata/[id]/members" options={PUSHED} />
        <Stack.Screen name="khata/[id]/invite" options={{ ...NATIVE_HEADER, animation: "slide_from_bottom" }} />
        <Stack.Screen name="khata/[id]/insights" options={PUSHED} />
        <Stack.Screen name="khata/[id]/settlements" options={PUSHED} />
        <Stack.Screen name="invite/[id]" options={{ ...NATIVE_HEADER, animation: "slide_from_bottom" }} />
      </Stack.Protected>

      <Stack.Protected guard={!isAuthenticated}>
        <Stack.Screen name="(auth)/welcome" />
        <Stack.Screen name="(auth)/login" options={{ animation: "fade" }} />
        <Stack.Screen name="(auth)/signup" options={{ animation: "fade" }} />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  // The status bar is the one piece of chrome Uniwind cannot class.
  const { theme } = useUniwind();

  // Light is applied at import time (lib/appearance); this replaces it with a saved choice.
  useEffect(() => {
    void applyStoredAppearance();
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        {/* KeyboardProvider owns the native keyboard listeners; the sheet
            portal sits inside the Convex providers so a sheet's content can
            still run queries and mutations. */}
        <KeyboardProvider>
          <StatusBar style={theme === "dark" ? "light" : "dark"} />
          <ConvexProviders>
            <BottomSheetModalProvider>
              <Routes />
            </BottomSheetModalProvider>
          </ConvexProviders>
        </KeyboardProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
