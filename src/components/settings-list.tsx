import { Text, View } from "react-native";

import { Icon, type IconName } from "@/components/icons";
import { Card, Subtle, Tappable } from "@/components/ui";
import { useThemeColors } from "@/lib/theme";

/**
 * A grouped settings list, as the profile screens draw theirs: a heading, a
 * card of rows, and an optional note under it. Ported from Magic Agent's
 * Profile screen, so settings read the same way across both apps.
 */

/** Each settings row's tile colour, as the system settings apps tint theirs. */
export const TINT = {
  orange: "#fe8e00",
  green: "#16a34a",
  rose: "#ef4444",
  blue: "#2563eb",
  violet: "#7c3aed",
  amber: "#d97706",
  pink: "#db2777",
  slate: "#64748b",
  teal: "#0d9488",
} as const;

export function IconTile({ icon, tint, size = 34 }: { icon: IconName; tint: string; size?: number }) {
  return (
    <View
      style={{ width: size, height: size, borderRadius: size * 0.32, backgroundColor: `${tint}1f` }}
      className="items-center justify-center"
    >
      <Icon name={icon} size={Math.round(size * 0.5)} color={tint} />
    </View>
  );
}

export function Group({ title, children, note }: { title: string; children: React.ReactNode; note?: string }) {
  return (
    <View className="gap-2">
      <Text className="px-1 text-[13px] font-bold text-foreground">{title}</Text>
      <Card className="gap-0 overflow-hidden p-0">{children}</Card>
      {note ? <Subtle className="px-1 text-[11px] leading-4">{note}</Subtle> : null}
    </View>
  );
}

/** One row of a settings group: a tinted tile, what it is, where it stands, a chevron. */
export function SettingRow({
  icon,
  tint,
  title,
  subtitle,
  trailing,
  onPress,
  last = false,
}: {
  icon: IconName;
  tint: string;
  title: string;
  subtitle?: string;
  trailing?: React.ReactNode;
  onPress?: () => void;
  last?: boolean;
}) {
  const colors = useThemeColors();
  return (
    <Tappable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole="button"
      accessibilityLabel={subtitle ? `${title}. ${subtitle}` : title}
      className="flex-row items-center gap-3 px-4 py-3.5"
    >
      <IconTile icon={icon} tint={tint} />
      <View className="min-w-0 flex-1 flex-row items-center gap-3">
        <View className="min-w-0 flex-1 gap-0.5">
          <Text numberOfLines={1} className="text-[14.5px] font-semibold text-foreground">
            {title}
          </Text>
          {subtitle ? (
            <Subtle numberOfLines={1} className="text-[12px]">
              {subtitle}
            </Subtle>
          ) : null}
        </View>
        {trailing}
        {onPress ? <Icon name="arrow-right" size={15} color={colors.mutedForeground} /> : null}
      </View>
      {!last ? <View className="absolute bottom-0 left-[62px] right-0 h-px bg-border" /> : null}
    </Tappable>
  );
}
