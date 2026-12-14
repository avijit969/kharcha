import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Text, View } from "react-native";

import { DonutChart, normalise, Sparkline } from "@/components/charts/charts";
import { AnimatedNumber } from "@/components/charts/motion";
import { Icon, type IconName } from "@/components/icons";
import { Card, Subtle } from "@/components/ui";
import { category } from "@/lib/categories";
import { friendlyError } from "@/lib/errors";
import { moneyCompact, moneyWhole } from "@/lib/format";
import { useThemeColors } from "@/lib/theme";

/**
 * What the two insights screens (the tab and a khata's) share: the window
 * switch, the fetch-once report hook, the KPI tiles and the category ring.
 */

// ----------------------------------------------------------------- windows

export const WINDOWS = [
  { value: "7", label: "7D" },
  { value: "30", label: "30D" },
  { value: "90", label: "90D" },
] as const;

export type WindowValue = (typeof WINDOWS)[number]["value"];

/** The `days` argument `api.stats.*` takes. */
export function windowDays(value: WindowValue): 7 | 30 | 90 {
  return value === "7" ? 7 : value === "30" ? 30 : 90;
}

// ------------------------------------------------------------------ report

/**
 * A report fetched once rather than subscribed to (see AGENTS.md: a live
 * stats query re-runs on every write it read). Re-fetches when `key` changes
 * and on `refresh` (pull-to-refresh), keeping the last result on screen while
 * the next one loads so the charts morph instead of dropping to a skeleton.
 * A response that arrives after a newer request started is dropped.
 */
export function useReport<T>(key: string | null, load: () => Promise<T>, fallback: string) {
  // The last settled response, tagged with the key it answers; while `key`
  // differs from it, the report is loading.
  const [settled, setSettled] = useState<{ key: string; data?: T; error: string | null }>();
  const [refreshing, setRefreshing] = useState(false);
  const latest = useRef({ load, fallback });
  const ticket = useRef(0);

  useLayoutEffect(() => {
    latest.current = { load, fallback };
  });

  const run = useCallback(async (forKey: string) => {
    const mine = ++ticket.current;
    try {
      const data = await latest.current.load();
      if (mine === ticket.current) setSettled({ key: forKey, data, error: null });
    } catch (caught) {
      if (mine === ticket.current) {
        const error = friendlyError(caught, latest.current.fallback);
        setSettled((prev) => ({ key: forKey, data: prev?.data, error }));
      }
    } finally {
      if (mine === ticket.current) setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (key !== null) void run(key);
  }, [key, run]);

  const refresh = useCallback(() => {
    if (key === null) return;
    setRefreshing(true);
    void run(key);
  }, [key, run]);

  const data = settled?.data;
  const error = settled?.key === key ? settled.error : null;
  const loading = key !== null && settled?.key !== key;
  return { data, error, loading, refreshing, refresh };
}

// -------------------------------------------------------------------- kpis

export type Kpi = {
  key: string;
  label: string;
  icon: IconName;
  value: number;
  /** A per-day series for a sparkline in the corner. */
  trend?: number[];
};

/** KPI tiles two to a row, each figure counting up to its value. */
export function KpiGrid({ items }: { items: Kpi[] }) {
  const colors = useThemeColors();
  return (
    <View className="flex-row flex-wrap gap-3">
      {items.map((kpi) => (
        <Card key={kpi.key} className="min-w-[46%] flex-1 gap-3 p-4">
          <View className="flex-row items-center justify-between">
            <View className="size-8 items-center justify-center rounded-xl bg-primary/10">
              <Icon name={kpi.icon} size={16} color={colors.primary} />
            </View>
            {kpi.trend && kpi.trend.some((value) => value > 0) ? (
              <Sparkline points={normalise(kpi.trend)} color={colors.primary} width={56} height={20} />
            ) : null}
          </View>
          <View className="min-w-0">
            <AnimatedNumber
              value={kpi.value}
              numberOfLines={1}
              adjustsFontSizeToFit
              accessibilityLabel={`${kpi.label}: ${moneyWhole(kpi.value)}`}
              className="text-[22px] font-bold tracking-tight text-foreground"
            />
            <Subtle numberOfLines={1} className="text-[11.5px]">
              {kpi.label}
            </Subtle>
          </View>
        </Card>
      ))}
    </View>
  );
}

// --------------------------------------------------------------- categories

/** Spending by category: a ring with the total in the hole, and a legend. */
export function CategoryCard({
  data,
  days,
}: {
  data: { category: string; amount: number }[];
  days: number;
}) {
  const colors = useThemeColors();
  const rows = data.filter((row) => row.amount > 0);
  const total = rows.reduce((sum, row) => sum + row.amount, 0);

  return (
    <Card className="gap-4 p-5">
      <View className="gap-0.5">
        <Text className="text-[15px] font-semibold text-foreground">By category</Text>
        <Subtle>Where the money went in the last {days} days</Subtle>
      </View>

      {rows.length === 0 ? (
        <Subtle>Nothing spent in the last {days} days.</Subtle>
      ) : (
        <>
          <View className="items-center">
            <DonutChart
              size={156}
              data={rows.map((row) => {
                const meta = category(row.category);
                return { key: row.category, label: meta.label, value: row.amount, color: meta.color };
              })}
              center={
                <View className="items-center">
                  <Text
                    style={{ fontVariant: ["tabular-nums"] }}
                    className="text-[18px] font-bold tracking-tight text-foreground"
                  >
                    {moneyCompact(total)}
                  </Text>
                  <Subtle className="text-[11px]">spent</Subtle>
                </View>
              }
            />
          </View>

          <View className="gap-2.5">
            {rows.map((row) => {
              const meta = category(row.category);
              const percent = total > 0 ? Math.round((row.amount / total) * 100) : 0;
              return (
                <View
                  key={row.category}
                  accessible
                  accessibilityLabel={`${meta.label}: ${moneyWhole(row.amount)}, ${percent} percent`}
                  className="flex-row items-center gap-3"
                >
                  <View
                    style={{ backgroundColor: `${meta.color}1f` }}
                    className="size-8 items-center justify-center rounded-xl"
                  >
                    <Icon name={meta.icon} size={16} color={meta.color} />
                  </View>
                  <Text numberOfLines={1} className="min-w-0 flex-1 text-[13.5px] font-medium text-foreground">
                    {meta.label}
                  </Text>
                  <Text
                    style={{ fontVariant: ["tabular-nums"] }}
                    className="text-[13.5px] font-semibold text-foreground"
                  >
                    {moneyWhole(row.amount)}
                  </Text>
                  <View className="w-11 items-end">
                    <Text
                      style={{ fontVariant: ["tabular-nums"], color: colors.mutedForeground }}
                      className="text-[12px] font-medium"
                    >
                      {percent}%
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        </>
      )}
    </Card>
  );
}
