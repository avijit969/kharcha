import { useRef } from "react";
import { RefreshControl, Text, View } from "react-native";
import Animated from "react-native-reanimated";
import { useRouter } from "expo-router";

import { Button, IconButton } from "@/components/form";
import { Icon } from "@/components/icons";
import { KhataCard } from "@/components/khata/khata-card";
import { KhataFormSheet } from "@/components/khata/khata-form-sheet";
import { InviteCard } from "@/components/khata/invite-card";
import { enter } from "@/components/khata/motion";
import type { SheetRef } from "@/components/sheet";
import { CardListSkeleton, EmptyState, SkeletonLine } from "@/components/states";
import { Screen, ScreenScroll, Subtle, Tappable } from "@/components/ui";
import { UserAvatar } from "@/components/user-avatar";
import { firstName, greeting, moneyWhole } from "@/lib/format";
import { useThemeColors } from "@/lib/theme";
import { useCachedQuery } from "@/lib/use-cached-query";
import { api } from "@convex/_generated/api";

/**
 * Home: who you are, what you have spent, what is waiting for an answer, and
 * every khata you are in.
 */
export default function HomeScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const form = useRef<SheetRef>(null);

  const me = useCachedQuery(api.users.me, {});
  const khatas = useCachedQuery(api.khatas.list, {});
  const invites = useCachedQuery(api.invites.mine, {});
  const unread = useCachedQuery(api.notifications.unreadCount, {}) ?? 0;

  const total = khatas?.reduce((sum, khata) => sum + khata.totalSpent, 0) ?? 0;
  const count = khatas?.length ?? 0;
  const newKhata = () => form.current?.present();

  // Sections after the header and summary shift down when invites are showing.
  const hasInvites = (invites?.length ?? 0) > 0;
  const listAt = hasInvites ? 3 : 2;

  return (
    <Screen>
      <ScreenScroll
        contentClassName="gap-5 px-4"
        refreshControl={
          // Convex pushes every change over the websocket, so there is nothing
          // to re-fetch; the gesture is there because people reach for it.
          <RefreshControl refreshing={false} onRefresh={() => {}} tintColor={colors.mutedForeground} />
        }
      >
        {/* ------------------------------------------------------ header */}
        <Animated.View entering={enter(0)} className="flex-row items-center gap-3 pt-1">
          <Tappable
            onPress={() => router.push("/profile")}
            accessibilityRole="button"
            accessibilityLabel="Your profile"
            containerClassName="min-w-0 flex-1"
            className="flex-row items-center gap-3"
          >
            <UserAvatar name={me?.name ?? " "} url={me?.avatarUrl} size={46} />
            <View className="min-w-0 flex-1">
              <Text className="text-[13px] font-medium text-muted-foreground">{greeting()},</Text>
              {me === undefined ? (
                <View className="mt-1.5">
                  <SkeletonLine w="w-28" h={16} />
                </View>
              ) : (
                <Text numberOfLines={1} className="text-[20px] font-bold tracking-tight text-foreground">
                  {firstName(me?.name)}
                </Text>
              )}
            </View>
          </Tappable>
          <IconButton
            icon="bell"
            label={unread > 0 ? `Activity, ${unread} unread` : "Activity"}
            badge={unread > 0}
            onPress={() => router.push("/activity")}
          />
        </Animated.View>

        {/* ----------------------------------------------------- summary */}
        <Animated.View entering={enter(1)}>
          <View className="gap-4 overflow-hidden rounded-3xl border border-primary/20 bg-accent p-5">
            <View className="absolute -right-10 -top-12 size-40 rounded-full bg-primary/10" />
            <View className="absolute -bottom-16 right-16 size-32 rounded-full bg-primary/5" />

            <View className="flex-row items-center gap-2">
              <View className="size-8 items-center justify-center rounded-xl bg-primary/15">
                <Icon name="wallet" size={16} color={colors.primary} />
              </View>
              <Text className="text-[12.5px] font-semibold text-accent-foreground">Hisab Rakhiba Ta?</Text>
            </View>

            <View className="gap-1">
              {khatas === undefined ? (
                <View className="gap-2 py-1">
                  <SkeletonLine w="w-40" h={28} />
                  <SkeletonLine w="w-32" />
                </View>
              ) : (
                <>
                  <Text className="text-[32px] font-bold tracking-tight text-foreground">{moneyWhole(total)}</Text>
                  <Subtle>
                    {count === 0
                      ? "Nothing spent yet — start a khata to begin"
                      : `spent across ${count} ${count === 1 ? "khata" : "khatas"}`}
                  </Subtle>
                </>
              )}
            </View>

            <Button label="New khata" icon="plus" onPress={newKhata} />
          </View>
        </Animated.View>

        {/* --------------------------------------------- pending invites */}
        {hasInvites ? (
          <Animated.View entering={enter(2)} className="gap-2.5">
            <SectionHeading title="Pending invites" count={invites!.length} />
            {invites!.map((invite) => (
              <InviteCard key={invite._id} invite={invite} onOpen={() => router.push(`/invite/${invite._id}`)} />
            ))}
          </Animated.View>
        ) : null}

        {/* -------------------------------------------------- my khatas */}
        <View className="gap-2.5">
          <Animated.View entering={enter(listAt)}>
            <SectionHeading title="My khatas" count={khatas && khatas.length > 0 ? khatas.length : undefined} />
          </Animated.View>

          {khatas === undefined ? (
            <CardListSkeleton rows={3} height={196} />
          ) : khatas.length === 0 ? (
            <EmptyState
              icon="wallet"
              title="No khatas yet"
              description="Create one for a trip, your flat or the office chai fund, and invite the people you split with."
              action={<Button label="Create a khata" icon="plus" onPress={newKhata} />}
            />
          ) : (
            khatas.map((khata, index) => (
              <Animated.View key={khata._id} entering={enter(listAt + 1 + index)}>
                <KhataCard khata={khata} onPress={() => router.push(`/khata/${khata._id}`)} />
              </Animated.View>
            ))
          )}
        </View>
      </ScreenScroll>

      <KhataFormSheet ref={form} />
    </Screen>
  );
}

function SectionHeading({ title, count }: { title: string; count?: number }) {
  return (
    <View className="flex-row items-center gap-2 px-1">
      <Text className="text-[17px] font-bold tracking-tight text-foreground">{title}</Text>
      {count !== undefined ? (
        <View className="rounded-full bg-primary/15 px-2 py-px">
          <Text className="text-[11px] font-bold text-primary">{count}</Text>
        </View>
      ) : null}
    </View>
  );
}
