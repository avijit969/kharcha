import { useMemo, useRef, useState } from "react";
import { FlatList, Platform, ScrollView, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";

import { Button, IconButton } from "@/components/form";
import { Icon, type IconName } from "@/components/icons";
import { KharchaRow, myPart } from "@/components/kharcha/kharcha-row";
import { KharchaSheet } from "@/components/kharcha/kharcha-sheet";
import { NavHeader } from "@/components/nav-header";
import { Sheet, SheetDivider, SheetField, SheetTitle, type SheetRef } from "@/components/sheet";
import { EmptyState, PageFooter, RowListSkeleton } from "@/components/states";
import { Screen, Tappable } from "@/components/ui";
import { CATEGORIES, category as categoryOf, paymentModeLabel, type Category } from "@/lib/categories";
import { dayHeading, dayTime, firstName, money } from "@/lib/format";
import { useThemeColors } from "@/lib/theme";
import type { KharchaItem, Member } from "@/lib/types";
import { useCachedQuery } from "@/lib/use-cached-query";
import { usePages } from "@/lib/use-pages";

/**
 * Every expense in a khata, newest first, grouped by day.
 *
 * One flat list of day headings and rows rather than a SectionList, so each
 * day's rows can be drawn as one rounded card (first row rounds the top, last
 * the bottom) while the list stays virtualised.
 */

type Filter = "all" | Category;

type ListItem =
  | { type: "day"; key: string; label: string; total: number; count: number }
  | { type: "row"; key: string; item: KharchaItem; first: boolean; last: boolean };

function dayKey(ms: number) {
  const date = new Date(ms);
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

function group(rows: KharchaItem[]): ListItem[] {
  const out: ListItem[] = [];
  let index = 0;
  while (index < rows.length) {
    const key = dayKey(rows[index].spentAt);
    let end = index;
    while (end < rows.length && dayKey(rows[end].spentAt) === key) end++;
    const day = rows.slice(index, end);
    out.push({
      type: "day",
      key: `day:${key}`,
      label: dayHeading(day[0].spentAt),
      total: day.reduce((sum, row) => sum + row.amount, 0),
      count: day.length,
    });
    day.forEach((item, position) =>
      out.push({ type: "row", key: item._id, item, first: position === 0, last: position === day.length - 1 })
    );
    index = end;
  }
  return out;
}

export default function KharchasScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const khataId = id as Id<"khatas">;
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const khata = useCachedQuery(api.khatas.get, { khataId });
  const me = useCachedQuery(api.users.me);
  const pages = usePages(api.kharchas.list, { khataId }, { cache: true });

  const [filter, setFilter] = useState<Filter>("all");
  const [editing, setEditing] = useState<KharchaItem | null>(null);
  const [viewing, setViewing] = useState<KharchaItem | null>(null);
  const editSheet = useRef<SheetRef>(null);
  const detailSheet = useRef<SheetRef>(null);

  const rows = pages.results as KharchaItem[];
  const shown = useMemo(
    () => (filter === "all" ? rows : rows.filter((row) => row.category === filter)),
    [rows, filter]
  );
  const items = useMemo(() => group(shown), [shown]);

  const members: Member[] = khata?.members ?? [];
  const meId = me?._id ?? null;
  const ready = khata && meId;

  const openNew = () => {
    setEditing(null);
    editSheet.current?.present();
  };

  const open = (item: KharchaItem) => {
    if (!khata || !meId) return;
    if (item.paidBy._id === meId || khata.myRole === "admin") {
      setEditing(item);
      editSheet.current?.present();
    } else {
      setViewing(item);
      detailSheet.current?.present();
    }
  };

  const header = (
    <NavHeader
      title="Expenses"
      subtitle={khata?.name ?? " "}
      right={
        <IconButton
          icon="insights"
          label="Khata insights"
          onPress={() => router.push({ pathname: "/khata/[id]/insights", params: { id: khataId } })}
        />
      }
    >
      <CategoryFilter value={filter} onChange={setFilter} />
    </NavHeader>
  );

  if (khata === null) {
    return (
      <Screen>
        <NavHeader title="Expenses" />
        <View className="min-h-0 flex-1 justify-center">
          <EmptyState
            icon="receipt"
            title="Khata not found"
            description="It may have been deleted, or you're no longer a member."
          />
        </View>
      </Screen>
    );
  }

  const loadingFirst = pages.status === "LoadingFirstPage" || !ready;
  const nothingAtAll = !loadingFirst && rows.length === 0 && pages.status === "Exhausted";

  return (
    <Screen>
      {header}

      {loadingFirst ? (
        <View className="p-4">
          <RowListSkeleton rows={7} />
        </View>
      ) : nothingAtAll ? (
        <View className="min-h-0 flex-1 justify-center">
          <EmptyState
            icon="receipt"
            title="No kharcha yet"
            description="Add your first expense to start the hisab."
            action={<Button label="Add expense" icon="plus" onPress={openNew} />}
          />
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(entry) => entry.key}
          className="min-h-0 flex-1"
          contentContainerClassName="px-4 pt-2"
          contentContainerStyle={{ paddingBottom: 24 }}
          contentInsetAdjustmentBehavior={Platform.OS === "ios" ? "automatic" : undefined}
          showsVerticalScrollIndicator={false}
          onEndReached={pages.more}
          onEndReachedThreshold={0.6}
          ListEmptyComponent={
            pages.status === "Exhausted" ? (
              <EmptyState
                icon={filter === "all" ? "receipt" : categoryOf(filter).icon}
                title={`No ${categoryOf(filter).label.toLowerCase()} expenses`}
                description="Nothing in this category yet. Pick another, or All."
              />
            ) : undefined
          }
          ListFooterComponent={<PageFooter loading={pages.status === "LoadingMore"} />}
          renderItem={({ item: entry, index }) =>
            entry.type === "day" ? (
              <View className={`flex-row items-end justify-between px-1 pb-2 ${index === 0 ? "pt-2" : "pt-5"}`}>
                <Text className="text-[13px] font-bold text-foreground">{entry.label}</Text>
                <Text
                  style={{ fontVariant: ["tabular-nums"] }}
                  className="text-[12px] font-medium text-muted-foreground"
                >
                  {money(Math.round(entry.total * 100) / 100)}
                </Text>
              </View>
            ) : (
              <Animated.View
                entering={index < 12 ? FadeInDown.delay(40 + index * 30).duration(360) : undefined}
                className={`overflow-hidden border-x border-border bg-card ${
                  entry.first ? "rounded-t-3xl border-t" : ""
                } ${entry.last ? "rounded-b-3xl border-b" : ""}`}
              >
                <KharchaRow item={entry.item} meId={meId!} onPress={() => open(entry.item)} />
                {!entry.last ? <View className="ml-[68px] h-px bg-border" /> : null}
              </Animated.View>
            )
          }
        />
      )}

      {!nothingAtAll ? (
        <View
          style={{ paddingBottom: Math.max(insets.bottom, 12) }}
          className="border-t border-border bg-card px-4 pt-3"
        >
          <Button label="Add expense" icon="plus" disabled={!ready} onPress={openNew} />
        </View>
      ) : null}

      {ready ? (
        <KharchaSheet ref={editSheet} khataId={khataId} members={members} meId={meId} editing={editing} />
      ) : null}

      <Sheet ref={detailSheet} onDismiss={() => setViewing(null)}>
        {viewing && meId ? <KharchaDetail item={viewing} members={members} meId={meId} /> : null}
      </Sheet>
    </Screen>
  );
}

/** What a member who can't edit an expense sees when they tap it. */
function KharchaDetail({ item, members, meId }: { item: KharchaItem; members: Member[]; meId: Id<"users"> }) {
  const kind = categoryOf(item.category);
  const nameOf = (userId: Id<"users">) =>
    userId === meId ? "You" : (members.find((member) => member._id === userId)?.name ?? "A former member");
  const each = item.splitWith.length > 0 ? item.amount / item.splitWith.length : 0;
  const mine = myPart(item, meId);

  return (
    <>
      <View className="flex-row items-center gap-3">
        <View
          style={{ backgroundColor: `${kind.color}1f` }}
          className="size-11 items-center justify-center rounded-[14px]"
        >
          <Icon name={kind.icon} size={22} color={kind.color} />
        </View>
        <View className="min-w-0 flex-1">
          <SheetTitle subtitle={`${kind.label} · ${mine.label}`}>{item.name}</SheetTitle>
        </View>
      </View>
      <SheetDivider />
      <SheetField label="Amount" value={money(item.amount)} />
      <SheetField
        label="Paid by"
        value={item.paidBy._id === meId ? "You" : item.paidBy.name}
      />
      <SheetField label="Paid via" value={paymentModeLabel(item.paymentMode)} />
      <SheetField label="Date" value={dayTime(item.spentAt)} />
      <SheetDivider />
      <SheetField
        label={`Split between ${item.splitWith.length} · ${money(Math.round(each * 100) / 100)} each`}
        value={item.splitWith.map((userId) => (userId === meId ? "You" : firstName(nameOf(userId)))).join(", ")}
      />
      <SheetField
        label="Edited"
        value={item.updatedAt ? dayTime(item.updatedAt) : null}
      />
    </>
  );
}

/** "All" and every category, as a scrolling row of chips under the header. */
function CategoryFilter({ value, onChange }: { value: Filter; onChange: (next: Filter) => void }) {
  const colors = useThemeColors();
  const options: { value: Filter; label: string; icon: IconName; color: string }[] = [
    { value: "all", label: "All", icon: "receipt", color: colors.primary },
    ...CATEGORIES.map((entry) => ({ ...entry })),
  ];
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      className="-mx-4"
      contentContainerClassName="gap-2 px-4"
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Tappable
            key={option.value}
            onPress={() => onChange(option.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            style={selected ? { backgroundColor: `${option.color}1f`, borderColor: option.color } : undefined}
            className="h-9 flex-row items-center gap-1.5 rounded-full border border-border bg-card px-3"
          >
            <Icon name={option.icon} size={15} color={selected ? option.color : colors.mutedForeground} />
            <Text className={`text-[12.5px] ${selected ? "font-semibold text-foreground" : "text-muted-foreground"}`}>
              {option.label}
            </Text>
          </Tappable>
        );
      })}
    </ScrollView>
  );
}
