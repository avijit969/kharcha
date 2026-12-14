import { Text, View } from "react-native";

import type { Id } from "@convex/_generated/dataModel";

import { Icon } from "@/components/icons";
import { Subtle, Tappable } from "@/components/ui";
import { category as categoryOf, paymentModeLabel } from "@/lib/categories";
import { firstName, money, time } from "@/lib/format";
import type { KharchaItem } from "@/lib/types";

/**
 * One expense in a card list: a category tile, what it was and who paid, the
 * amount, and what it means for me — the line people actually scan for.
 *
 * Has no divider of its own; the list draws one between rows.
 */
export function KharchaRow({
  item,
  meId,
  onPress,
}: {
  item: KharchaItem;
  meId: Id<"users">;
  onPress?: () => void;
}) {
  const kind = categoryOf(item.category);
  const paidByMe = item.paidBy._id === meId;
  const payer = paidByMe ? "You" : firstName(item.paidBy.name);
  const mine = myPart(item, meId);

  return (
    <Tappable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole="button"
      accessibilityLabel={`${item.name}, ${money(item.amount)}, paid by ${payer}. ${mine.label}`}
      className="flex-row items-center gap-3 px-4 py-3.5"
    >
      <View
        style={{ backgroundColor: `${kind.color}1f` }}
        className="size-10 items-center justify-center rounded-[13px]"
      >
        <Icon name={kind.icon} size={20} color={kind.color} />
      </View>

      <View className="min-w-0 flex-1 gap-0.5">
        <Text numberOfLines={1} className="text-[14.5px] font-semibold text-foreground">
          {item.name}
        </Text>
        <Subtle numberOfLines={1} className="text-[12px]">
          {`Paid by ${payer} · ${paymentModeLabel(item.paymentMode)} · ${time(item.spentAt)}`}
        </Subtle>
      </View>

      <View className="items-end gap-0.5">
        <Text
          style={{ fontVariant: ["tabular-nums"] }}
          className="text-[14.5px] font-semibold text-foreground"
        >
          {money(item.amount)}
        </Text>
        <Text
          numberOfLines={1}
          className={`text-[11.5px] ${
            mine.tone === "owe"
              ? "text-destructive"
              : mine.tone === "lent"
                ? "text-success"
                : "text-muted-foreground"
          }`}
        >
          {mine.label}
        </Text>
      </View>
    </Tappable>
  );
}

/** My side of an equal split: what I owe the payer, or what I lent the rest. */
export function myPart(
  item: Pick<KharchaItem, "amount" | "paidBy" | "splitWith">,
  meId: Id<"users">
): { tone: "owe" | "lent" | "none"; amount: number; label: string } {
  const people = item.splitWith.length;
  const myShare = people > 0 && item.splitWith.includes(meId) ? item.amount / people : 0;

  if (item.paidBy._id === meId) {
    const lent = item.amount - myShare;
    if (lent <= 0.004) return { tone: "none", amount: 0, label: "just you" };
    return { tone: "lent", amount: lent, label: `you lent ${money(round(lent))}` };
  }
  if (myShare > 0) return { tone: "owe", amount: myShare, label: `you owe ${money(round(myShare))}` };
  return { tone: "none", amount: 0, label: "not involved" };
}

function round(value: number) {
  return Math.round(value * 100) / 100;
}
