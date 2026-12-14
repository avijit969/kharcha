import { useState } from "react";
import { Linking, RefreshControl, ScrollView, Share, Text, View } from "react-native";
import Animated from "react-native-reanimated";
import { useConvex } from "convex/react";
import { type Href, useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Legend } from "@/components/charts/charts";
import { CategoryCard, KpiGrid, useReport, WINDOWS, windowDays, type WindowValue } from "@/components/charts/insights";
import { enter, GrowBar } from "@/components/charts/motion";
import { dailyPoints, TrendChart } from "@/components/charts/trend-chart";
import { Button, ErrorBanner } from "@/components/form";
import { Icon } from "@/components/icons";
import { NavHeader } from "@/components/nav-header";
import { DashboardSkeleton, Skeleton } from "@/components/states";
import { Card, Divider, PillTabs, Screen, SectionLabel, Subtle, Tappable } from "@/components/ui";
import { UserAvatar } from "@/components/user-avatar";
import { money, moneyWhole } from "@/lib/format";
import { useThemeColors } from "@/lib/theme";
import type { Debt } from "@/lib/types";
import { useCachedQuery } from "@/lib/use-cached-query";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { showAlert } from "@/lib/alert";

/** The hisab as plain text, for Share and WhatsApp. */
function summaryText(name: string, total: number, debts: Debt[]): string {
  const head = `${name} — hisab\nTotal: ${money(total)}\n\n`;
  if (debts.length === 0) return `${head}Everyone is settled up 🎉`;
  return `${head}Settlements:\n${debts
    .map((debt) => `${debt.from.name} pays ${money(debt.amount)} to ${debt.to.name}`)
    .join("\n")}`;
}

async function shareText(message: string) {
  try {
    await Share.share({ message });
  } catch {
    showAlert("Couldn't share", "Please try again.");
  }
}

async function shareOnWhatsApp(message: string) {
  try {
    await Linking.openURL(`https://wa.me/?text=${encodeURIComponent(message)}`);
  } catch {
    await shareText(message);
  }
}

/**
 * One khata's analytics: spending over a window (fetched once per window, as
 * a report), who paid against their share, and the live balances with a
 * shareable summary of who pays whom.
 */
export default function KhataInsightsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const khataId = id as Id<"khatas">;
  const convex = useConvex();
  const router = useRouter();
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const [window, setWindow] = useState<WindowValue>("30");
  const days = windowDays(window);

  const khata = useCachedQuery(api.khatas.get, { khataId });
  const balances = useCachedQuery(api.balances.forKhata, { khataId });
  const me = useCachedQuery(api.users.me, {});

  const report = useReport(
    `${khataId}:${window}`,
    () => convex.query(api.stats.khata, { khataId, now: Date.now(), days }),
    "Couldn't load this khata's insights. Pull down to try again."
  );
  const stats = report.data;

  const myShare = stats?.byMember.find((member) => member._id === me?._id)?.share ?? 0;
  const spenders = (stats?.byMember ?? []).filter((member) => member.paid > 0 || member.share > 0);
  const top = Math.max(1, ...spenders.flatMap((member) => [member.paid, member.share]));

  const name = khata?.name ?? "Khata";
  const text = balances ? summaryText(name, balances.totalSpent, balances.debts) : "";

  return (
    <Screen>
      <NavHeader title="Insights" subtitle={khata?.name ?? ""} />

      <ScrollView
        className="min-h-0 flex-1"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ padding: 16, paddingBottom: Math.max(insets.bottom, 16) + 24, gap: 20 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={report.refreshing}
            onRefresh={report.refresh}
            tintColor={colors.mutedForeground}
            colors={[colors.primary]}
          />
        }
      >
        <Animated.View entering={enter(0)} className="flex-row items-center justify-between gap-3 px-1">
          <Subtle numberOfLines={1} className="min-w-0 flex-1">
            Last {days} days
          </Subtle>
          <PillTabs options={WINDOWS} value={window} onChange={setWindow} />
        </Animated.View>

        {report.error ? (
          <View className="gap-3">
            <ErrorBanner message={report.error} />
            {stats === undefined ? (
              <Button label="Try again" tone="secondary" icon="refresh" busy={report.refreshing} onPress={report.refresh} />
            ) : null}
          </View>
        ) : null}

        {stats === undefined ? (
          report.error ? null : <DashboardSkeleton />
        ) : (
          <>
            <Animated.View entering={enter(1)}>
              <KpiGrid
                items={[
                  {
                    key: "window",
                    label: `Spent · last ${days} days`,
                    icon: "trend",
                    value: stats.windowTotal,
                    trend: stats.daily.map((point) => point.amount),
                  },
                  { key: "month", label: "This month", icon: "calendar", value: stats.thisMonth },
                  { key: "share", label: `Your share · ${days} days`, icon: "wallet", value: myShare },
                  { key: "total", label: "All time", icon: "receipt", value: khata?.totalSpent ?? 0 },
                ]}
              />
            </Animated.View>

            <Animated.View entering={enter(2)}>
              <Card className="p-5">
                <TrendChart
                  points={dailyPoints(stats.daily)}
                  title={`Spending · last ${days} days`}
                  value={stats.windowTotal}
                  height={120}
                />
              </Card>
            </Animated.View>

            <Animated.View entering={enter(3)}>
              <CategoryCard data={stats.byCategory} days={days} />
            </Animated.View>

            {/* ------------------------------------------------ who paid */}
            <Animated.View entering={enter(4)}>
              <Card className="gap-4 p-5">
                <View className="flex-row items-start justify-between gap-3">
                  <View className="min-w-0 flex-1 gap-0.5">
                    <Text className="text-[15px] font-semibold text-foreground">Who paid</Text>
                    <Subtle>What each member paid against their share</Subtle>
                  </View>
                </View>
                {spenders.length === 0 ? (
                  <Subtle>Nobody spent anything in the last {days} days.</Subtle>
                ) : (
                  <>
                    <Legend
                      items={[
                        { label: "Paid", color: colors.series },
                        { label: "Share", color: colors.seriesAlt },
                      ]}
                    />
                    <View className="gap-4">
                      {spenders.map((member, index) => (
                        <View
                          key={member._id}
                          accessible
                          accessibilityLabel={`${member.name} paid ${moneyWhole(member.paid)}, share ${moneyWhole(member.share)}`}
                          className="flex-row items-center gap-3"
                        >
                          <UserAvatar name={member.name} url={member.avatarUrl} size={34} />
                          <View className="min-w-0 flex-1 gap-1.5">
                            <View className="flex-row items-baseline gap-2">
                              <Text numberOfLines={1} className="min-w-0 flex-1 text-[13.5px] font-semibold text-foreground">
                                {member._id === me?._id ? "You" : member.name}
                              </Text>
                              <Text
                                style={{ fontVariant: ["tabular-nums"] }}
                                className="text-[13.5px] font-semibold text-foreground"
                              >
                                {moneyWhole(member.paid)}
                              </Text>
                            </View>
                            <GrowBar ratio={member.paid / top} color={colors.series} track={colors.muted} delay={index * 60} />
                            <GrowBar
                              ratio={member.share / top}
                              color={colors.seriesAlt}
                              track={colors.muted}
                              height={4}
                              delay={index * 60 + 80}
                            />
                            <Subtle className="text-[11.5px]">Share {moneyWhole(member.share)}</Subtle>
                          </View>
                        </View>
                      ))}
                    </View>
                  </>
                )}
              </Card>
            </Animated.View>
          </>
        )}

        {/* --------------------------------------------------- balances */}
        <Animated.View entering={enter(5)}>
          <Card className="gap-4 p-5">
            <View className="flex-row items-start justify-between gap-3">
              <View className="min-w-0 flex-1 gap-0.5">
                <Text className="text-[15px] font-semibold text-foreground">Balances</Text>
                <Subtle>The fewest payments that settle everyone up</Subtle>
              </View>
              <Tappable
                onPress={() => router.push(`/khata/${khataId}/settlements` as Href)}
                accessibilityRole="button"
                accessibilityLabel="Settlement history"
                hitSlop={8}
                className="flex-row items-center gap-1 py-1"
              >
                <Text className="text-[13px] font-semibold text-primary">History</Text>
                <Icon name="chevron" size={14} color={colors.primary} />
              </Tappable>
            </View>

            {balances === undefined ? (
              <View className="gap-2.5">
                <Skeleton height={44} radius={16} />
                <Skeleton height={44} radius={16} />
              </View>
            ) : (
              <>
                {balances.me.youOwe > 0 || balances.me.owedToYou > 0 ? (
                  <View
                    style={{
                      backgroundColor: `${balances.me.youOwe > 0 ? colors.destructive : colors.success}14`,
                    }}
                    className="flex-row items-center gap-2 rounded-2xl px-3.5 py-2.5"
                  >
                    <Icon
                      name="wallet"
                      size={16}
                      color={balances.me.youOwe > 0 ? colors.destructive : colors.success}
                    />
                    <Text
                      style={{ color: balances.me.youOwe > 0 ? colors.destructive : colors.success }}
                      className="flex-1 text-[13px] font-semibold"
                    >
                      {balances.me.youOwe > 0
                        ? `You owe ${money(balances.me.youOwe)}`
                        : `You're owed ${money(balances.me.owedToYou)}`}
                    </Text>
                  </View>
                ) : null}

                {balances.debts.length === 0 ? (
                  <View className="flex-row items-center gap-3">
                    <View className="size-10 items-center justify-center rounded-2xl bg-primary/10">
                      <Icon name="check" size={20} color={colors.primary} />
                    </View>
                    <View className="min-w-0 flex-1">
                      <Text className="text-[14px] font-semibold text-foreground">Everyone is settled up</Text>
                      <Subtle className="text-[12px]">Nobody owes anybody in this khata.</Subtle>
                    </View>
                  </View>
                ) : (
                  <View className="gap-3">
                    {balances.debts.map((debt) => (
                      <View
                        key={`${debt.from._id}-${debt.to._id}`}
                        accessible
                        accessibilityLabel={`${debt.from.name} pays ${money(debt.amount)} to ${debt.to.name}`}
                        className="flex-row items-center gap-2.5"
                      >
                        <UserAvatar name={debt.from.name} url={debt.from.avatarUrl} size={30} />
                        <Icon name="arrow-right" size={14} color={colors.mutedForeground} />
                        <UserAvatar name={debt.to.name} url={debt.to.avatarUrl} size={30} />
                        <Text numberOfLines={2} className="min-w-0 flex-1 text-[13px] text-foreground">
                          <Text className="font-semibold">{debt.from._id === me?._id ? "You" : debt.from.name}</Text>
                          {debt.from._id === me?._id ? " pay " : " pays "}
                          <Text className="font-semibold">{debt.to._id === me?._id ? "you" : debt.to.name}</Text>
                        </Text>
                        <Text
                          style={{ fontVariant: ["tabular-nums"], color: colors.primary }}
                          className="text-[14px] font-bold"
                        >
                          {money(debt.amount)}
                        </Text>
                      </View>
                    ))}
                  </View>
                )}

                <Divider />

                <View className="gap-3">
                  <View>
                    <SectionLabel>Share summary</SectionLabel>
                    <Subtle className="text-[12px]">Send the hisab to the group: total spent and who pays whom.</Subtle>
                  </View>
                  {/* Button has no container class, so each sits in a flex-1 View to share the row. */}
                  <View className="flex-row gap-3">
                    <View className="flex-1">
                      <Button label="Share" tone="secondary" icon="share" onPress={() => void shareText(text)} />
                    </View>
                    <View className="flex-1">
                      <Button label="WhatsApp" icon="whatsapp" onPress={() => void shareOnWhatsApp(text)} />
                    </View>
                  </View>
                </View>
              </>
            )}
          </Card>
        </Animated.View>
      </ScrollView>
    </Screen>
  );
}
