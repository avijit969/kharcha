import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { useMutation } from "convex/react";
import { type Href, useRouter } from "expo-router";

import { EASE_OUT, enter } from "@/components/charts/motion";
import { IconButton } from "@/components/form";
import { Icon, type IconName } from "@/components/icons";
import { EmptyState, PageFooter, RowListSkeleton } from "@/components/states";
import { Card, Screen, ScreenScroll, SectionLabel, Subtle, Tappable, Title } from "@/components/ui";
import { friendlyError } from "@/lib/errors";
import { dayHeading, since } from "@/lib/format";
import { useThemeColors } from "@/lib/theme";
import { useCachedQuery } from "@/lib/use-cached-query";
import { usePages } from "@/lib/use-pages";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { showAlert } from "@/lib/alert";

type Notification = {
  _id: Id<"notifications">;
  title: string;
  body: string;
  type: "invite" | "kharcha" | "settlement" | "member";
  url: string | null;
  viewed: boolean;
  _creationTime: number;
};

const ICONS: Record<Notification["type"], IconName> = {
  invite: "user-plus",
  kharcha: "receipt",
  settlement: "settle",
  member: "group",
};

/** Consecutive rows under one day heading — the list is newest first. */
function byDay(items: Notification[]): { heading: string; start: number; items: Notification[] }[] {
  const now = Date.now();
  const groups: { heading: string; start: number; items: Notification[] }[] = [];
  items.forEach((item, index) => {
    const heading = dayHeading(item._creationTime, now);
    const group = groups[groups.length - 1];
    if (group && group.heading === heading) group.items.push(item);
    else groups.push({ heading, start: index, items: [item] });
  });
  return groups;
}

function Row({
  item,
  index,
  last,
  onOpen,
}: {
  item: Notification;
  index: number;
  last: boolean;
  onOpen: (item: Notification) => void;
}) {
  const colors = useThemeColors();
  const fresh = !item.viewed;
  return (
    <Animated.View entering={FadeInDown.delay(Math.min(index, 8) * 40).duration(320).easing(EASE_OUT)}>
      <Tappable
        onPress={() => onOpen(item)}
        accessibilityRole="button"
        accessibilityLabel={`${fresh ? "Unread. " : ""}${item.title}. ${item.body}. ${since(item._creationTime)}`}
        className="flex-row items-start gap-3 px-4 py-3.5"
      >
        <View
          className={`size-10 items-center justify-center rounded-2xl ${fresh ? "bg-primary/10" : "bg-muted"}`}
        >
          <Icon name={ICONS[item.type] ?? "bell"} size={18} color={fresh ? colors.primary : colors.mutedForeground} />
        </View>
        <View className="min-w-0 flex-1 gap-0.5">
          <View className="flex-row items-center gap-2">
            <Text
              numberOfLines={1}
              className={`min-w-0 flex-1 text-[14px] text-foreground ${fresh ? "font-semibold" : "font-medium"}`}
            >
              {item.title}
            </Text>
            <Subtle className="text-[11px]">{since(item._creationTime)}</Subtle>
            {fresh ? <View className="size-2 rounded-full bg-primary" /> : null}
          </View>
          <Subtle numberOfLines={2} className="text-[12.5px] leading-[18px]">
            {item.body}
          </Subtle>
        </View>
        {!last ? <View className="absolute bottom-0 left-[68px] right-0 h-px bg-border" /> : null}
      </Tappable>
    </Animated.View>
  );
}

/**
 * Everything the person was notified about — invites, new expenses,
 * settlements, members joining — newest first, under day headings. A row
 * marks itself read and opens what it is about.
 */
export default function ActivityScreen() {
  const router = useRouter();
  const pages = usePages(api.notifications.list, {}, { cache: true });
  const unread = useCachedQuery(api.notifications.unreadCount, {}) ?? 0;
  const markRead = useMutation(api.notifications.markRead);
  const markAllRead = useMutation(api.notifications.markAllRead);
  const clearAll = useMutation(api.notifications.clearAll);
  const [marking, setMarking] = useState(false);

  const items = pages.status === "LoadingFirstPage" ? undefined : (pages.results as Notification[]);

  const open = (item: Notification) => {
    if (!item.viewed) void markRead({ notificationId: item._id }).catch(() => {});
    if (item.url && item.url.startsWith("/")) router.push(item.url as Href);
  };

  const readAll = async () => {
    setMarking(true);
    try {
      await markAllRead({});
    } catch (error) {
      showAlert("Couldn't mark as read", friendlyError(error));
    } finally {
      setMarking(false);
    }
  };

  const confirmClear = () => {
    showAlert("Clear all notifications?", "This removes everything from Activity. It can't be undone.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Clear all",
        style: "destructive",
        onPress: async () => {
          try {
            await clearAll({});
            void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
          } catch (error) {
            showAlert("Couldn't clear notifications", friendlyError(error));
          }
        },
      },
    ]);
  };

  return (
    <Screen>
      <ScreenScroll contentClassName="gap-5 px-4" onEndReached={pages.more}>
        <Animated.View entering={enter(0)} className="flex-row items-center justify-between gap-3 px-1">
          <View className="min-w-0 flex-1">
            <Title>Activity</Title>
            {unread > 0 ? <Subtle>{unread > 99 ? "99+" : unread} unread</Subtle> : null}
          </View>
          {unread > 0 ? (
            <Pressable
              onPress={() => void readAll()}
              disabled={marking}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Mark all read"
              className="h-11 justify-center px-1"
            >
              <Text className={`text-[13px] font-semibold text-primary ${marking ? "opacity-50" : ""}`}>
                Mark all read
              </Text>
            </Pressable>
          ) : null}
          {items && items.length > 0 ? (
            <IconButton icon="trash" tone="destructive" label="Clear all notifications" onPress={confirmClear} />
          ) : null}
        </Animated.View>

        {items === undefined ? (
          <RowListSkeleton rows={6} />
        ) : items.length === 0 ? (
          <EmptyState
            icon="bell"
            title="You're all caught up"
            description="New expenses and invites will show up here."
          />
        ) : (
          <>
            {byDay(items).map((group) => (
              <View key={group.heading} className="gap-0">
                <View className="px-1">
                  <SectionLabel>{group.heading}</SectionLabel>
                </View>
                <Card className="gap-0 overflow-hidden p-0">
                  {group.items.map((item, index) => (
                    <Row
                      key={item._id}
                      item={item}
                      index={group.start + index}
                      last={index === group.items.length - 1}
                      onOpen={open}
                    />
                  ))}
                </Card>
              </View>
            ))}
            <PageFooter loading={pages.status === "LoadingMore"} />
          </>
        )}
      </ScreenScroll>
    </Screen>
  );
}
