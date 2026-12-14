import { useState } from "react";
import { RefreshControl, Text, View } from "react-native";
import Animated from "react-native-reanimated";
import { useConvex } from "convex/react";
import { type Href, useRouter } from "expo-router";

import { enter } from "@/components/charts/motion";
import { CategoryCard, KpiGrid, useReport, WINDOWS, windowDays, type WindowValue } from "@/components/charts/insights";
import { dailyPoints, TrendChart } from "@/components/charts/trend-chart";
import { Button, ErrorBanner } from "@/components/form";
import { Icon } from "@/components/icons";
import { DashboardSkeleton, EmptyState } from "@/components/states";
import { Card, PillTabs, Screen, ScreenScroll, Subtle, Tappable, Title } from "@/components/ui";
import { category } from "@/lib/categories";
import { day, firstName, moneyWhole } from "@/lib/format";
import { useThemeColors } from "@/lib/theme";
import { api } from "@convex/_generated/api";

/**
 * Spending across every khata the person is in, over a 7, 30 or 90 day
 * window. A report, so it is fetched once per window (and on pull-to-refresh)
 * rather than subscribed to.
 */
export default function InsightsScreen() {
  const convex = useConvex();
  const router = useRouter();
  const colors = useThemeColors();
  const [window, setWindow] = useState<WindowValue>("30");
  const days = windowDays(window);

  const report = useReport(
    window,
    () => convex.query(api.stats.overview, { now: Date.now(), days }),
    "Couldn't load your insights. Pull down to try again."
  );
  const stats = report.data;
  const empty = stats !== undefined && stats.totalSpent === 0 && stats.recent.length === 0;

  return (
    <Screen>
      <ScreenScroll
        contentClassName="gap-5 px-4"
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
          <View className="min-w-0 flex-1">
            <Title>Insights</Title>
            {stats && !empty ? (
              <Subtle numberOfLines={1}>{moneyWhole(stats.totalSpent)} spent across your khatas</Subtle>
            ) : null}
          </View>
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
        ) : empty ? (
          <EmptyState
            icon="insights"
            title="No kharcha yet"
            description="Add an expense to a khata and your spending shows up here."
          />
        ) : (
          <>
            <Animated.View entering={enter(1)}>
              <KpiGrid
                items={[
                  { key: "month", label: "This month", icon: "calendar", value: stats.thisMonth },
                  {
                    key: "window",
                    label: `Spent · last ${days} days`,
                    icon: "trend",
                    value: stats.windowTotal,
                    trend: stats.daily.map((point) => point.amount),
                  },
                  { key: "share", label: `Your share · ${days} days`, icon: "wallet", value: stats.myShare },
                  { key: "total", label: "All time", icon: "receipt", value: stats.totalSpent },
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

            {stats.recent.length > 0 ? (
              <Animated.View entering={enter(4)} className="gap-2.5">
                <Text className="px-1 text-[17px] font-bold tracking-tight text-foreground">Recent kharcha</Text>
                <Card className="gap-0 p-1.5">
                  {stats.recent.map((item) => {
                    const meta = category(item.category);
                    return (
                      <Tappable
                        key={item._id}
                        onPress={() => router.push(`/khata/${item.khataId}` as Href)}
                        accessibilityRole="button"
                        accessibilityLabel={`${item.name}, ${moneyWhole(item.amount)}, in ${item.khataName}, paid by ${item.paidBy.name}`}
                        className="flex-row items-center gap-3 rounded-[20px] px-3 py-3"
                      >
                        <View
                          style={{ backgroundColor: `${meta.color}1f` }}
                          className="size-10 items-center justify-center rounded-2xl"
                        >
                          <Icon name={meta.icon} size={18} color={meta.color} />
                        </View>
                        <View className="min-w-0 flex-1 gap-0.5">
                          <Text numberOfLines={1} className="text-[14px] font-semibold text-foreground">
                            {item.name}
                          </Text>
                          <Subtle numberOfLines={1} className="text-[12px]">
                            {item.khataName} · {firstName(item.paidBy.name)} paid
                          </Subtle>
                        </View>
                        <View className="items-end gap-0.5">
                          <Text
                            style={{ fontVariant: ["tabular-nums"] }}
                            className="text-[14px] font-semibold text-foreground"
                          >
                            {moneyWhole(item.amount)}
                          </Text>
                          <Subtle className="text-[11px]">{day(item.spentAt)}</Subtle>
                        </View>
                      </Tappable>
                    );
                  })}
                </Card>
              </Animated.View>
            ) : null}
          </>
        )}
      </ScreenScroll>
    </Screen>
  );
}
