import { Text, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";

import { Icon } from "@/components/icons";
import { Card, Subtle } from "@/components/ui";
import { UserAvatar } from "@/components/user-avatar";
import { firstName, money } from "@/lib/format";
import { useThemeColors } from "@/lib/theme";
import type { Debt, SettlePreset } from "@/lib/types";
import type { Id } from "@convex/_generated/dataModel";

import { EASE_OUT } from "./motion";
import { PillButton } from "./pill-button";

/**
 * Who owes whom, simplified — the old DebtsSummary. Rows that involve you are
 * coloured (red when you owe, green when you are owed) and carry a Settle
 * button that opens the settle-up sheet already filled in.
 */
export function BalancesCard({
  debts,
  meId,
  onSettle,
}: {
  debts: Debt[];
  meId: Id<"users"> | undefined;
  onSettle: (preset: SettlePreset) => void;
}) {
  const colors = useThemeColors();

  if (debts.length === 0) {
    return (
      <Card className="flex-row items-center gap-3 p-4">
        <View className="size-11 items-center justify-center rounded-2xl bg-success/10">
          <Icon name="check" size={22} color={colors.success} />
        </View>
        <View className="min-w-0 flex-1">
          <Text className="text-[14.5px] font-semibold text-foreground">All settled up!</Text>
          <Subtle className="text-[12px]">No outstanding debts in this group.</Subtle>
        </View>
      </Card>
    );
  }

  const label = (person: Debt["from"]) => (person._id === meId ? "You" : firstName(person.name));

  // Yours first: they are the ones you can act on.
  const sorted = [...debts].sort((a, b) => {
    const mine = (debt: Debt) => (debt.from._id === meId || debt.to._id === meId ? 0 : 1);
    return mine(a) - mine(b) || b.amount - a.amount;
  });

  return (
    <Card className="gap-0 p-1.5">
      {sorted.map((debt, index) => {
        const youOwe = debt.from._id === meId;
        const owedToYou = debt.to._id === meId;
        const involved = youOwe || owedToYou;
        const tone = youOwe ? colors.destructive : owedToYou ? colors.success : colors.mutedForeground;
        return (
          <Animated.View
            key={`${debt.from._id}-${debt.to._id}`}
            entering={FadeInDown.delay(index * 50).duration(360).easing(EASE_OUT)}
            style={involved ? { backgroundColor: `${tone}0f` } : undefined}
            className="flex-row items-center gap-3 rounded-[20px] px-3 py-3"
          >
            <View className="flex-row items-center">
              <UserAvatar name={debt.from.name} url={debt.from.avatarUrl} size={32} />
              <View className="mx-1">
                <Icon name="arrow-right" size={14} color={colors.mutedForeground} />
              </View>
              <UserAvatar name={debt.to.name} url={debt.to.avatarUrl} size={32} />
            </View>

            <View className="min-w-0 flex-1 gap-0.5">
              <Text numberOfLines={1} className="text-[13.5px] text-foreground">
                <Text style={youOwe ? { color: colors.destructive } : undefined} className="font-semibold">
                  {label(debt.from)}
                </Text>
                {youOwe ? " owe " : " owes "}
                <Text style={owedToYou ? { color: colors.success } : undefined} className="font-semibold">
                  {owedToYou ? "you" : label(debt.to)}
                </Text>
              </Text>
              <Text style={{ color: involved ? tone : colors.foreground }} className="text-[14px] font-bold">
                {money(debt.amount)}
              </Text>
            </View>

            {involved ? (
              <PillButton
                label="Settle"
                icon="settle"
                tone={youOwe ? "primary" : "secondary"}
                accessibilityLabel={`Settle ${money(debt.amount)} between ${label(debt.from)} and ${owedToYou ? "you" : label(debt.to)}`}
                onPress={() => onSettle({ fromId: debt.from._id, toId: debt.to._id, amount: debt.amount })}
              />
            ) : null}
          </Animated.View>
        );
      })}
    </Card>
  );
}
