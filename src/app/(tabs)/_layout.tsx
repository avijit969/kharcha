import { Text, View } from "react-native";
import { Tabs, type BottomTabBarProps } from "expo-router/js-tabs";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { TabBar, TabBarItem } from "@/components/glass-tab-bar";
import { TabBarFade } from "@/components/tab-bar-fade";
import { TABS, TabIcon } from "@/components/tab-icon";
import { useThemeColors } from "@/lib/theme";
import { useCachedQuery } from "@/lib/use-cached-query";
import { usePush } from "@/lib/use-push";
import { api } from "@convex/_generated/api";

const NAMES = TABS.map((tab) => tab.name);

/**
 * Android and the web: Magic Agent's floating glass bar. One pill slides
 * between the tabs and can be dragged along the bar; the content scrolls
 * underneath and fades out behind it.
 */
function FloatingTabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const current = state.routes[state.index]?.name ?? "index";
  const unread = useCachedQuery(api.notifications.unreadCount, {}) ?? 0;

  const select = (name: string) => {
    const route = state.routes.find((row) => row.name === name);
    if (!route) return;
    const event = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
    if (name !== current && !event.defaultPrevented) navigateToTab(route.key);
  };

  return (
    <>
      <TabBarFade />
      <View
        pointerEvents="box-none"
        style={{ position: "absolute", left: 16, right: 16, bottom: Math.max(insets.bottom, 10) }}
      >
        <TabBar
          values={NAMES}
          value={current}
          onValueChange={select}
          style={{ elevation: 12, backgroundColor: `${colors.card}e6` }}
        >
          {TABS.map((tab) => (
            <TabBarItem
              key={tab.name}
              value={tab.name}
              label={tab.title}
              icon={({ selected }) => (
                <View>
                  <TabIcon tab={tab} selected={selected} />
                  {tab.name === "activity" && unread > 0 ? (
                    <View className="absolute -right-2 -top-1 min-w-4 items-center rounded-full bg-destructive px-1">
                      <View className="h-4 justify-center">
                        <Text className="text-[9.5px] font-bold text-white">{unread > 99 ? "99+" : unread}</Text>
                      </View>
                    </View>
                  ) : null}
                </View>
              )}
            />
          ))}
        </TabBar>
      </View>
    </>
  );
}

export default function TabsLayout() {
  // Registers for push and routes notification taps; needs a session, so it lives here.
  usePush();

  return (
    <Tabs
      // Hidden tabs stay mounted; frozen, their live queries stop re-rendering them in the background.
      screenOptions={{ headerShown: false, freezeOnBlur: true }}
      tabBar={(props) => <FloatingTabBar {...props} />}
    >
      {TABS.map((tab) => (
        <Tabs.Screen key={tab.name} name={tab.name} options={{ title: tab.title }} />
      ))}
    </Tabs>
  );
}
