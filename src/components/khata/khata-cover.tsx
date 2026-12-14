import { Text, View } from "react-native";
import { Image } from "expo-image";

import { Icon } from "@/components/icons";
import { useThemeColors } from "@/lib/theme";

/**
 * A khata's cover photo, or — when it has none — its initial on the brand's
 * soft orange, so a khata without a photo still has a face of its own rather
 * than a grey hole.
 */
export function KhataCover({
  name,
  url,
  height,
  width,
  radius = 0,
}: {
  name: string;
  url: string | null | undefined;
  height: number;
  /** Omit to fill the parent's width. */
  width?: number;
  radius?: number;
}) {
  const colors = useThemeColors();
  const shape = { width: width ?? ("100%" as const), height, borderRadius: radius };

  if (url) {
    return (
      <Image
        source={{ uri: url }}
        style={shape}
        contentFit="cover"
        transition={250}
        accessibilityLabel={`${name} cover`}
      />
    );
  }

  const initial = name.trim()[0]?.toUpperCase() ?? "K";
  // Big enough to read as a monogram, never so big it crowds a banner.
  const glyph = Math.min(height * 0.42, 48);
  const banner = width === undefined && height >= 96;

  return (
    <View style={shape} className="items-center justify-center overflow-hidden bg-accent">
      {banner ? (
        // A few faint marks in the corners, so a wide placeholder is not a flat slab.
        <>
          <View className="absolute -right-6 -top-8 size-32 rounded-full bg-primary/10" />
          <View className="absolute -bottom-10 -left-4 size-28 rounded-full bg-primary/5" />
          <View className="absolute bottom-3 right-4 opacity-40">
            <Icon name="wallet" size={22} color={colors.primary} />
          </View>
        </>
      ) : null}
      <Text style={{ fontSize: glyph, color: colors.primary }} className="font-bold">
        {initial}
      </Text>
    </View>
  );
}
