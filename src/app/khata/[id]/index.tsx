import { Fragment, useRef, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import Animated from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMutation } from "convex/react";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button, IconButton } from "@/components/form";
import { Icon, type IconName } from "@/components/icons";
import { KharchaRow } from "@/components/kharcha/kharcha-row";
import { KharchaSheet } from "@/components/kharcha/kharcha-sheet";
import { SettleSheet } from "@/components/kharcha/settle-sheet";
import { BalancesCard } from "@/components/khata/balances-card";
import { KhataCover } from "@/components/khata/khata-cover";
import { KhataFormSheet } from "@/components/khata/khata-form-sheet";
import { KhataOptionsSheet, type KhataOption } from "@/components/khata/khata-options-sheet";
import { KhataErrorBoundary, KhataUnavailable } from "@/components/khata/khata-unavailable";
import { enter } from "@/components/khata/motion";
import { NavHeader } from "@/components/nav-header";
import { IconTile, TINT } from "@/components/settings-list";
import type { SheetRef } from "@/components/sheet";
import { Skeleton, SkeletonLine } from "@/components/states";
import { Card, Divider, Screen, SectionLabel, Subtle, Tappable } from "@/components/ui";
import { AvatarStack } from "@/components/user-avatar";
import { day, firstName, money, moneyWhole } from "@/lib/format";
import { friendlyError } from "@/lib/errors";
import { useThemeColors } from "@/lib/theme";
import type { KharchaItem, SettlePreset } from "@/lib/types";
import { useCachedQuery } from "@/lib/use-cached-query";
import { usePages } from "@/lib/use-pages";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { showAlert } from "@/lib/alert";

export const ErrorBoundary = KhataErrorBoundary;

const RECENT = 5;

/**
 * A khata: its cover, the money in it, who owes whom, the latest expenses,
 * and the two things people open it to do — add an expense, settle up.
 */
export default function KhataScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const khataId = id as Id<"khatas">;
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();

  // Set just before leaving or deleting, so this screen's queries stop before
  // the backend starts refusing them ("not a member") on the way out.
  const [gone, setGone] = useState(false);

  const me = useCachedQuery(api.users.me, {});
  const khata = useCachedQuery(api.khatas.get, gone ? "skip" : { khataId });
  const live = !gone && !!khata;
  const balances = useCachedQuery(api.balances.forKhata, live ? { khataId } : "skip");
  const kharchas = usePages(api.kharchas.list, live ? { khataId } : "skip", { cache: true });

  const leave = useMutation(api.khatas.leave);
  const remove = useMutation(api.khatas.remove);

  const options = useRef<SheetRef>(null);
  const edit = useRef<SheetRef>(null);
  const kharchaSheet = useRef<SheetRef>(null);
  const settleSheet = useRef<SheetRef>(null);
  const [editing, setEditing] = useState<KharchaItem | null>(null);
  const [preset, setPreset] = useState<SettlePreset | null>(null);

  if (gone) return <Screen />;
  if (khata === null) return <KhataUnavailable />;

  const loading = khata === undefined;
  const isAdmin = khata?.myRole === "admin";
  const meId = me?._id;
  const recent = kharchas.results.slice(0, RECENT);

  const openKharcha = (item: KharchaItem | null) => {
    setEditing(item);
    // After the state lands, so the sheet mounts with the right expense.
    requestAnimationFrame(() => kharchaSheet.current?.present());
  };
  const openSettle = (next: SettlePreset | null) => {
    setPreset(next);
    requestAnimationFrame(() => settleSheet.current?.present());
  };

  const confirmLeave = () => {
    if (!khata) return;
    const alone = khata.members.length === 1;
    showAlert(
      "Leave this khata?",
      alone
        ? "You are the only member, so leaving deletes the khata and all its expenses."
        : "You'll stop seeing its expenses. Your past expenses and splits stay in the khata.",
      [
        { text: "Stay", style: "cancel" },
        {
          text: "Leave",
          style: "destructive",
          onPress: async () => {
            setGone(true);
            try {
              await leave({ khataId });
              void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              router.back();
            } catch (caught) {
              setGone(false);
              showAlert("Couldn't leave", friendlyError(caught, "Please try again in a moment."));
            }
          },
        },
      ]
    );
  };

  const confirmDelete = () => {
    if (!khata) return;
    showAlert(
      `Delete ${khata.name}?`,
      "Every expense and settlement in it is deleted for everyone. This can't be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            setGone(true);
            try {
              await remove({ khataId });
              void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              router.back();
            } catch (caught) {
              setGone(false);
              showAlert("Couldn't delete", friendlyError(caught, "Please try again in a moment."));
            }
          },
        },
      ]
    );
  };

  const onOption = (option: KhataOption) => {
    if (option === "edit") edit.current?.present();
    else if (option === "members") router.push(`/khata/${khataId}/members`);
    else if (option === "invite") router.push(`/khata/${khataId}/invite`);
    else if (option === "settlements") router.push(`/khata/${khataId}/settlements`);
    else if (option === "leave") confirmLeave();
    else confirmDelete();
  };

  const mine = balances?.me;

  return (
    <Screen>
      <NavHeader
        title={khata?.name ?? "Khata"}
        right={
          khata ? <IconButton icon="more" label="Khata options" onPress={() => options.current?.present()} /> : null
        }
      />

      <ScrollView
        className="min-h-0 flex-1"
        contentContainerClassName="gap-5 px-4 pt-4"
        contentContainerStyle={{ paddingBottom: 28 }}
        showsVerticalScrollIndicator={false}
      >
        {/* ------------------------------------------------------- hero */}
        <Animated.View entering={enter(0)}>
          {loading ? (
            <Skeleton height={190} radius={24} />
          ) : khata.coverUrl ? (
            <View className="overflow-hidden rounded-3xl">
              <KhataCover name={khata.name} url={khata.coverUrl} height={200} />
              <LinearGradient
                pointerEvents="none"
                colors={["rgba(0,0,0,0)", "rgba(0,0,0,0.72)"]}
                locations={[0.35, 1]}
                style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0 }}
              />
              <View className="absolute bottom-0 left-0 right-0 gap-0.5 p-4">
                <Text numberOfLines={1} className="text-[22px] font-bold tracking-tight text-white">
                  {khata.name}
                </Text>
                {khata.description ? (
                  <Text numberOfLines={2} className="text-[13px] text-white/85">
                    {khata.description}
                  </Text>
                ) : null}
              </View>
            </View>
          ) : (
            <View className="flex-row items-center gap-4 rounded-3xl border border-primary/20 bg-accent p-4">
              <View className="overflow-hidden rounded-2xl">
                <KhataCover name={khata.name} url={null} width={64} height={64} radius={18} />
              </View>
              <View className="min-w-0 flex-1 gap-0.5">
                <Text numberOfLines={2} className="text-[20px] font-bold tracking-tight text-foreground">
                  {khata.name}
                </Text>
                <Subtle numberOfLines={2}>{khata.description || "No description yet."}</Subtle>
              </View>
            </View>
          )}
        </Animated.View>

        {/* ------------------------------------------------------ stats */}
        <Animated.View entering={enter(1)}>
          <Card className="gap-4 p-0">
            <View className="flex-row px-4 pt-4">
              <View className="flex-1 gap-1">
                <Text className="text-[10.5px] uppercase tracking-widest text-muted-foreground">Total spent</Text>
                {loading ? (
                  <SkeletonLine w="w-24" h={22} />
                ) : (
                  <Text className="text-[24px] font-bold tracking-tight text-primary">
                    {moneyWhole(khata.totalSpent)}
                  </Text>
                )}
                {khata ? (
                  <Subtle className="text-[12px]">
                    {khata.kharchaCount === 1 ? "1 expense" : `${khata.kharchaCount} expenses`}
                  </Subtle>
                ) : null}
              </View>
              <View className="mx-3 w-px bg-border" />
              <View className="flex-1 gap-1">
                <Text className="text-[10.5px] uppercase tracking-widest text-muted-foreground">Your balance</Text>
                {mine === undefined ? (
                  <SkeletonLine w="w-24" h={22} />
                ) : mine.youOwe > 0 ? (
                  <>
                    <Text className="text-[24px] font-bold tracking-tight text-destructive">{money(mine.youOwe)}</Text>
                    <Text className="text-[12px] text-destructive">You owe</Text>
                  </>
                ) : mine.owedToYou > 0 ? (
                  <>
                    <Text className="text-[24px] font-bold tracking-tight text-success">{money(mine.owedToYou)}</Text>
                    <Text className="text-[12px] text-success">You are owed</Text>
                  </>
                ) : (
                  <>
                    <Text className="text-[18px] font-bold tracking-tight text-foreground">All settled up</Text>
                    <Subtle className="text-[12px]">Hisab clear</Subtle>
                  </>
                )}
              </View>
            </View>

            <Tappable
              onPress={() => router.push(`/khata/${khataId}/members`)}
              disabled={!khata}
              accessibilityRole="button"
              accessibilityLabel="Members"
              className="flex-row items-center gap-3 border-t border-border px-4 py-3"
            >
              {khata ? (
                <AvatarStack people={khata.members} total={khata.members.length} size={28} max={5} />
              ) : (
                <Skeleton height={28} radius={999} className="w-20" />
              )}
              <Subtle className="flex-1 text-[12.5px]" numberOfLines={1}>
                {khata
                  ? khata.members.length === 1
                    ? "Just you — invite people to split"
                    : `${khata.members.length} members`
                  : " "}
              </Subtle>
              <Icon name="arrow-right" size={15} color={colors.mutedForeground} />
            </Tappable>
          </Card>
        </Animated.View>

        {/* --------------------------------------------------- balances */}
        <Animated.View entering={enter(2)}>
          <SectionLabel>Balances</SectionLabel>
          {balances === undefined ? (
            <Skeleton height={76} radius={24} />
          ) : (
            <BalancesCard debts={balances.debts} meId={meId} onSettle={(next) => openSettle(next)} />
          )}
        </Animated.View>

        {/* --------------------------------------------- recent expenses */}
        <Animated.View entering={enter(3)}>
          <View className="flex-row items-center justify-between">
            <SectionLabel>Recent expenses</SectionLabel>
            {recent.length > 0 ? (
              <Tappable
                onPress={() => router.push(`/khata/${khataId}/kharchas`)}
                accessibilityRole="button"
                hitSlop={8}
                className="-mt-2 flex-row items-center gap-1"
              >
                <Text className="text-[12.5px] font-semibold text-primary">See all</Text>
                <Icon name="chevron" size={14} color={colors.primary} />
              </Tappable>
            ) : null}
          </View>
          {kharchas.status === "LoadingFirstPage" || !meId ? (
            <Skeleton height={150} radius={24} />
          ) : recent.length === 0 ? (
            <Card className="flex-row items-center gap-3 p-4">
              <View className="size-11 items-center justify-center rounded-2xl bg-accent">
                <Icon name="receipt" size={20} color={colors.primary} />
              </View>
              <View className="min-w-0 flex-1">
                <Text className="text-[14.5px] font-semibold text-foreground">No kharcha yet</Text>
                <Subtle className="text-[12px]">Add the first expense and Kharcha splits it for you.</Subtle>
              </View>
            </Card>
          ) : (
            <Card className="gap-0 overflow-hidden p-0">
              {recent.map((item, index) => (
                <Fragment key={item._id}>
                  {index > 0 ? <Divider /> : null}
                  <KharchaRow item={item} meId={meId} onPress={() => openKharcha(item)} />
                </Fragment>
              ))}
            </Card>
          )}
        </Animated.View>

        {/* ------------------------------------------------ quick links */}
        <Animated.View entering={enter(4)} className="flex-row gap-3">
          <QuickLink
            icon="chart"
            tint={TINT.orange}
            title="Insights"
            subtitle="Where it went"
            onPress={() => router.push(`/khata/${khataId}/insights`)}
          />
          <QuickLink
            icon="settle"
            tint={TINT.violet}
            title="Settlements"
            subtitle="Who paid back"
            onPress={() => router.push(`/khata/${khataId}/settlements`)}
          />
        </Animated.View>

        {khata ? (
          <Animated.View entering={enter(5)}>
            <Subtle className="text-center text-[11.5px]">
              Started by {khata.createdBy._id === meId ? "you" : firstName(khata.createdBy.name)} on{" "}
              {day(khata._creationTime)}
            </Subtle>
          </Animated.View>
        ) : null}
      </ScrollView>

      {/* ------------------------------------------------- action bar */}
      <View
        style={{ paddingBottom: Math.max(insets.bottom, 12) }}
        className="flex-row gap-3 border-t border-border bg-card px-4 pt-3"
      >
        <View className="flex-1">
          <Button label="Add expense" icon="plus" disabled={!khata || !meId} onPress={() => openKharcha(null)} />
        </View>
        <Button
          label="Settle up"
          icon="settle"
          tone="secondary"
          disabled={!khata || !meId}
          onPress={() => openSettle(null)}
        />
      </View>

      {/* ------------------------------------------------------ sheets */}
      {khata ? (
        <>
          <KhataOptionsSheet
            ref={options}
            name={khata.name}
            isAdmin={isAdmin}
            memberCount={khata.members.length}
            onSelect={onOption}
          />
          {isAdmin ? <KhataFormSheet ref={edit} khata={khata} /> : null}
        </>
      ) : null}
      {khata && meId ? (
        <>
          <KharchaSheet
            ref={kharchaSheet}
            khataId={khataId}
            members={khata.members}
            meId={meId}
            editing={editing}
            onDismiss={() => setEditing(null)}
          />
          <SettleSheet
            ref={settleSheet}
            khataId={khataId}
            members={khata.members}
            meId={meId}
            preset={preset}
            onDismiss={() => setPreset(null)}
          />
        </>
      ) : null}
    </Screen>
  );
}

function QuickLink({
  icon,
  tint,
  title,
  subtitle,
  onPress,
}: {
  icon: IconName;
  tint: string;
  title: string;
  subtitle: string;
  onPress: () => void;
}) {
  return (
    <Tappable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      containerClassName="flex-1"
      className="gap-3 rounded-3xl border border-border bg-card p-4"
    >
      <IconTile icon={icon} tint={tint} />
      <View className="gap-0.5">
        <Text className="text-[14.5px] font-semibold text-foreground">{title}</Text>
        <Subtle className="text-[12px]">{subtitle}</Subtle>
      </View>
    </Tappable>
  );
}
