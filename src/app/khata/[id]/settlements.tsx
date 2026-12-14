import { useRef, useState } from "react";
import { FlatList, Platform, Pressable, Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import * as Haptics from "expo-haptics";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useMutation } from "convex/react";
import type { FunctionReturnType } from "convex/server";

import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";

import { Button } from "@/components/form";
import { Icon } from "@/components/icons";
import { SettleSheet } from "@/components/kharcha/settle-sheet";
import { NavHeader } from "@/components/nav-header";
import type { SheetRef } from "@/components/sheet";
import { EmptyState, RowListSkeleton } from "@/components/states";
import { Screen, Subtle, Tappable } from "@/components/ui";
import { UserAvatar } from "@/components/user-avatar";
import { paymentModeLabel } from "@/lib/categories";
import { friendlyError } from "@/lib/errors";
import { dayTime, firstName, money } from "@/lib/format";
import { useThemeColors } from "@/lib/theme";
import type { Member } from "@/lib/types";
import { useCachedQuery } from "@/lib/use-cached-query";
import { showAlert } from "@/lib/alert";

/**
 * Every repayment recorded in a khata, newest first.
 *
 * A payment is deleted from its row's "more" button or a long press — only by
 * whoever paid it or an admin, which is what the backend allows too.
 */

type Settlement = FunctionReturnType<typeof api.settlements.list>[number];

export default function SettlementsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const khataId = id as Id<"khatas">;
  const insets = useSafeAreaInsets();

  const khata = useCachedQuery(api.khatas.get, { khataId });
  const me = useCachedQuery(api.users.me);
  const settlements = useCachedQuery(api.settlements.list, { khataId });
  const remove = useMutation(api.settlements.remove);

  const sheet = useRef<SheetRef>(null);
  const [removing, setRemoving] = useState<Id<"settlements"> | null>(null);

  const members: Member[] = khata?.members ?? [];
  const meId = me?._id ?? null;
  const isAdmin = khata?.myRole === "admin";

  const canDelete = (row: Settlement) => isAdmin || row.payer._id === meId;

  const confirmDelete = (row: Settlement) => {
    const sentence = `${who(row.payer._id, row.payer.name, meId, true)} paid ${who(
      row.payee._id,
      row.payee.name,
      meId,
      false
    )} ${money(row.amount)}`;
    showAlert("Delete this payment?", `${sentence}. Balances will go back to how they were before it.`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          setRemoving(row._id);
          try {
            await remove({ settlementId: row._id });
            void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          } catch (caught) {
            showAlert("Couldn't delete the payment", friendlyError(caught));
          } finally {
            setRemoving(null);
          }
        },
      },
    ]);
  };

  if (khata === null) {
    return (
      <Screen>
        <NavHeader title="Settlements" />
        <View className="min-h-0 flex-1 justify-center">
          <EmptyState
            icon="settle"
            title="Khata not found"
            description="It may have been deleted, or you're no longer a member."
          />
        </View>
      </Screen>
    );
  }

  const ready = khata !== undefined && meId !== null;
  const loading = settlements === undefined || !ready;
  const empty = !loading && settlements.length === 0;

  return (
    <Screen>
      <NavHeader title="Settlements" subtitle={khata?.name ?? " "} />

      {loading ? (
        <View className="p-4">
          <RowListSkeleton rows={5} />
        </View>
      ) : empty ? (
        <View className="min-h-0 flex-1 justify-center">
          <EmptyState
            icon="settle"
            title="No payments yet"
            description="When someone pays back what they owe, record it here so the hisab stays straight."
            action={<Button label="Record a payment" icon="settle" onPress={() => sheet.current?.present()} />}
          />
        </View>
      ) : (
        <FlatList
          data={settlements}
          keyExtractor={(row) => row._id}
          className="min-h-0 flex-1"
          contentContainerClassName="px-4 pt-4"
          contentContainerStyle={{ paddingBottom: 24 }}
          contentInsetAdjustmentBehavior={Platform.OS === "ios" ? "automatic" : undefined}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={
            <Subtle className="px-1 pb-2 text-[12px]">
              {settlements.length} {settlements.length === 1 ? "payment" : "payments"} ·{" "}
              {money(Math.round(settlements.reduce((sum, row) => sum + row.amount, 0) * 100) / 100)} settled
            </Subtle>
          }
          renderItem={({ item: row, index }) => {
            const first = index === 0;
            const last = index === settlements.length - 1;
            return (
              <Animated.View
                entering={index < 12 ? FadeInDown.delay(40 + index * 30).duration(360) : undefined}
                className={`overflow-hidden border-x border-border bg-card ${first ? "rounded-t-3xl border-t" : ""} ${
                  last ? "rounded-b-3xl border-b" : ""
                }`}
                style={removing === row._id ? { opacity: 0.5 } : undefined}
              >
                <SettlementRow
                  row={row}
                  meId={meId}
                  onMore={canDelete(row) && removing === null ? () => confirmDelete(row) : undefined}
                />
                {!last ? <View className="ml-[92px] h-px bg-border" /> : null}
              </Animated.View>
            );
          }}
        />
      )}

      {!empty ? (
        <View
          style={{ paddingBottom: Math.max(insets.bottom, 12) }}
          className="border-t border-border bg-card px-4 pt-3"
        >
          <Button
            label="Record a payment"
            icon="settle"
            disabled={!ready}
            onPress={() => sheet.current?.present()}
          />
        </View>
      ) : null}

      {ready ? <SettleSheet ref={sheet} khataId={khataId} members={members} meId={meId} /> : null}
    </Screen>
  );
}

function who(userId: Id<"users">, name: string, meId: Id<"users"> | null, subject: boolean) {
  if (userId === meId) return subject ? "You" : "you";
  return firstName(name);
}

function SettlementRow({
  row,
  meId,
  onMore,
}: {
  row: Settlement;
  meId: Id<"users"> | null;
  onMore?: () => void;
}) {
  const colors = useThemeColors();
  const title = `${who(row.payer._id, row.payer.name, meId, true)} paid ${who(row.payee._id, row.payee.name, meId, false)}`;

  return (
    <Tappable
      onLongPress={onMore}
      delayLongPress={350}
      disabled={!onMore}
      accessibilityRole={onMore ? "button" : undefined}
      accessibilityLabel={`${title} ${money(row.amount)}`}
      accessibilityHint={onMore ? "Long-press for options" : undefined}
      className="flex-row items-center gap-3 py-3.5 pl-4 pr-2"
    >
      <View className="flex-row items-center">
        <UserAvatar name={row.payer.name} url={row.payer.avatarUrl} size={30} />
        <View className="mx-0.5">
          <Icon name="arrow-right" size={12} color={colors.mutedForeground} />
        </View>
        <UserAvatar name={row.payee.name} url={row.payee.avatarUrl} size={30} />
      </View>

      <View className="min-w-0 flex-1 gap-0.5">
        <Text numberOfLines={1} className="text-[14.5px] font-semibold text-foreground">
          {title}
        </Text>
        <Subtle numberOfLines={1} className="text-[12px]">
          {`${paymentModeLabel(row.paymentMode)} · ${dayTime(row.settledAt)}`}
        </Subtle>
        {row.note ? (
          <Subtle numberOfLines={2} className="text-[12px] italic">
            {row.note}
          </Subtle>
        ) : null}
      </View>

      <Text
        style={{ fontVariant: ["tabular-nums"] }}
        className="text-[14.5px] font-semibold text-foreground"
      >
        {money(row.amount)}
      </Text>

      {onMore ? (
        <Pressable
          onPress={onMore}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Payment options"
          className="size-8 items-center justify-center rounded-full active:bg-muted"
        >
          <Icon name="more" size={18} color={colors.mutedForeground} />
        </Pressable>
      ) : (
        <View className="w-2" />
      )}
    </Tappable>
  );
}
