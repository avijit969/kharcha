import type { SFSymbol } from "sf-symbols-typescript";

import { Icon, type IconName } from "@/components/icons";
import { useThemeColors } from "@/lib/theme";

/**
 * The four tabs. Android and the web draw the floating glass bar with these
 * icons; iOS hands the bar to UIKit and uses the SF Symbols.
 */
export const TABS: { name: string; title: string; icon: IconName; sf: SFSymbol; sfSelected: SFSymbol }[] = [
  { name: "index", title: "Home", icon: "home", sf: "house", sfSelected: "house.fill" },
  { name: "insights", title: "Insights", icon: "insights", sf: "chart.pie", sfSelected: "chart.pie.fill" },
  { name: "activity", title: "Activity", icon: "bell", sf: "bell", sfSelected: "bell.fill" },
  { name: "profile", title: "Profile", icon: "profile", sf: "person.crop.circle", sfSelected: "person.crop.circle.fill" },
];

export function TabIcon({ tab, selected }: { tab: (typeof TABS)[number]; selected: boolean }) {
  const colors = useThemeColors();
  return <Icon name={tab.icon} size={22} filled={selected} color={selected ? colors.primary : colors.mutedForeground} />;
}
