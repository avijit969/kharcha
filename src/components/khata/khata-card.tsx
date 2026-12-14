import { Text, View } from "react-native";
import type { FunctionReturnType } from "convex/server";

import { Icon } from "@/components/icons";
import { Subtle, Tappable } from "@/components/ui";
import { AvatarStack } from "@/components/user-avatar";
import { moneyWhole } from "@/lib/format";
import { useThemeColors } from "@/lib/theme";
import type { api } from "@convex/_generated/api";

import { KhataCover } from "./khata-cover";

export type KhataListItem = FunctionReturnType<typeof api.khatas.list>[number];

/**
 * One khata on Home: its cover, what it is, who is in it and how much has
 * gone through it. Everything here comes from `khatas.list` — no card runs a
 * query of its own, so a long list costs one subscription, not one per card.
 */
export function KhataCard({ khata, onPress }: { khata: KhataListItem; onPress: () => void }) {
  const colors = useThemeColors();
  const members = khata.memberCount === 1 ? "Just you" : `${khata.memberCount} members`;
  const expenses = khata.kharchaCount === 1 ? "1 expense" : `${khata.kharchaCount} expenses`;

  return (
    <Tappable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${khata.name}. ${members}. ${moneyWhole(khata.totalSpent)} spent.`}
      className="overflow-hidden rounded-3xl border border-border bg-card"
    >
      <View>
        <KhataCover name={khata.name} url={khata.coverUrl} height={112} />
        {khata.role === "admin" ? (
          <View className="absolute right-3 top-3 flex-row items-center gap-1 rounded-full bg-card/90 px-2 py-1">
            <Icon name="crown" size={11} color={colors.primary} />
            <Text className="text-[10px] font-semibold text-foreground">Admin</Text>
          </View>
        ) : null}
      </View>

      <View className="gap-3 p-4">
        <View className="flex-row items-start gap-3">
          <View className="min-w-0 flex-1 gap-0.5">
            <Text numberOfLines={1} className="text-[15px] font-semibold text-foreground">
              {khata.name}
            </Text>
            <Subtle numberOfLines={1}>{khata.description || expenses}</Subtle>
          </View>
          <View className="items-end">
            <Text className="text-[15px] font-bold tracking-tight text-foreground">
              {moneyWhole(khata.totalSpent)}
            </Text>
            <Text className="text-[10.5px] uppercase tracking-widest text-muted-foreground">spent</Text>
          </View>
        </View>

        <View className="flex-row items-center gap-2.5">
          <AvatarStack people={khata.members} total={khata.memberCount} size={24} />
          <Subtle className="flex-1 text-[12px]" numberOfLines={1}>
            {khata.description ? `${members} · ${expenses}` : members}
          </Subtle>
          <Icon name="arrow-right" size={15} color={colors.mutedForeground} />
        </View>
      </View>
    </Tappable>
  );
}
