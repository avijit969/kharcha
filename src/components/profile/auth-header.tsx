import { Text, View } from "react-native";
import { Image } from "expo-image";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { IconButton } from "@/components/form";

export function AuthHeader({ topSpacing = 24, back }: {
  topSpacing?: number;
  back?: { label: string; onPress: () => void };
}) {
  const insets = useSafeAreaInsets();

  return (
    <View
      className="shrink-0"
      style={{
        paddingTop: Math.max(insets.top + 10, topSpacing),
        paddingLeft: Math.max(insets.left, 20),
        paddingRight: Math.max(insets.right, 20),
      }}
    >
      <View className="mx-auto min-h-12 w-full max-w-[400px] justify-center">
        <View className="flex-row items-center justify-center gap-0.5" accessible accessibilityLabel="Kharcha">
          <Image
            source={require("@/assets/images/icon.png")}
            style={{ width: 48, height: 48 }}
            contentFit="contain"
            accessible={false}
            accessibilityIgnoresInvertColors
          />
          <Text className="text-xl font-bold tracking-tight text-foreground">Kharcha</Text>
        </View>
        {back && (
          <View className="absolute inset-y-0 left-0 justify-center">
            <IconButton icon="back" label={back.label} onPress={back.onPress} />
          </View>
        )}
      </View>
    </View>
  );
}
