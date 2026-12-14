import { NativeTabs } from "expo-router/unstable-native-tabs";

import { TABS } from "@/components/tab-icon";
import { useThemeColors } from "@/lib/theme";
import { useCachedQuery } from "@/lib/use-cached-query";
import { usePush } from "@/lib/use-push";
import { api } from "@convex/_generated/api";

/**
 * iOS: UIKit's own tab bar (Liquid Glass on iOS 26), as Magic Agent does —
 * SF Symbols, the system's minimise-on-scroll and a native badge.
 */
export default function TabsLayout() {
  const colors = useThemeColors();
  const unread = useCachedQuery(api.notifications.unreadCount, {}) ?? 0;

  // Registers for push and routes notification taps; needs a session, so it lives here.
  usePush();

  return (
    <NativeTabs tintColor={colors.primary} minimizeBehavior="onScrollDown">
      {TABS.map((tab) => (
        <NativeTabs.Trigger key={tab.name} name={tab.name}>
          <NativeTabs.Trigger.Icon sf={{ default: tab.sf, selected: tab.sfSelected }} />
          <NativeTabs.Trigger.Label>{tab.title}</NativeTabs.Trigger.Label>
          {tab.name === "activity" ? (
            <NativeTabs.Trigger.Badge hidden={unread === 0}>
              {unread > 99 ? "99+" : String(unread)}
            </NativeTabs.Trigger.Badge>
          ) : null}
        </NativeTabs.Trigger>
      ))}
    </NativeTabs>
  );
}
