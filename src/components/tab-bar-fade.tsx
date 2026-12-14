import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useThemeColors } from "@/lib/theme";

/**
 * A soft fade at the foot of the screen, behind Android's floating tab bar:
 * content scrolling under the bar melts into the background instead of being
 * cut off by it, the way iOS edges blur.
 *
 * A gradient rather than a real blur. expo-blur would need a native rebuild,
 * and on Android its blur is still experimental; several stops of the
 * background colour read as the same progressive softening.
 */
export function TabBarFade() {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const ground = colors.background;

  return (
    <LinearGradient
      pointerEvents="none"
      colors={[`${ground}00`, `${ground}66`, `${ground}c2`, `${ground}eb`, ground]}
      locations={[0, 0.3, 0.6, 0.82, 1]}
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 0,
        height: Math.max(insets.bottom, 10) + 104,
      }}
    />
  );
}
