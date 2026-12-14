import * as Pika from "@pikaicons/core-free";
import Svg, { Path } from "react-native-svg";

import { PikaIcon, type PikaIconData } from "@/components/pika-icon";

/**
 * Every icon in the app, by role rather than by glyph, so a screen asks for
 * "settle" and not for whichever arrow happens to stand for it.
 *
 * Pikaicons (the set Magic Agent uses) for everything it has; a few strokes
 * drawn here on the same 24px grid, 1.75 wide, for what it lacks.
 */
export type IconName =
  | "home"
  | "insights"
  | "bell"
  | "profile"
  | "back"
  | "chevron"
  | "chevron-down"
  | "plus"
  | "search"
  | "close"
  | "check"
  | "more"
  | "edit"
  | "trash"
  | "wallet"
  | "receipt"
  | "settle"
  | "group"
  | "user-plus"
  | "crown"
  | "calendar"
  | "clock"
  | "camera"
  | "image"
  | "share"
  | "whatsapp"
  | "mail"
  | "lock"
  | "eye"
  | "eye-off"
  | "logout"
  | "moon"
  | "sun"
  | "settings"
  | "shield"
  | "alert"
  | "info"
  | "refresh"
  | "chart"
  | "pie"
  | "trend"
  | "tag"
  | "link"
  | "arrow-right"
  | "arrow-down"
  | "play"
  | "pause"
  | "leave"
  | "at"
  | "key"
  | "heart"
  | "palette"
  // categories
  | "food"
  | "transport"
  | "shopping"
  | "healthcare"
  | "utilities"
  | "entertainment"
  | "travel"
  | "fuel"
  | "others"
  // payment modes
  | "cash"
  | "online"
  | "card"
  | "upi"
  | "bank";

type Glyph = { stroke: PikaIconData; solid?: PikaIconData };

const PIKA: Partial<Record<IconName, Glyph>> = {
  home: { stroke: Pika.HomeIcon, solid: Pika.HomeSolidIcon },
  insights: { stroke: Pika.Piechart01Icon, solid: Pika.Piechart01SolidIcon },
  bell: { stroke: Pika.NotificationBellOnIcon, solid: Pika.NotificationBellOnSolidIcon },
  profile: { stroke: Pika.UserCircleIcon, solid: Pika.UserCircleSolidIcon },
  back: { stroke: Pika.ChevronLeftIcon },
  chevron: { stroke: Pika.ChevronRightIcon },
  "chevron-down": { stroke: Pika.ChevronDownIcon },
  plus: { stroke: Pika.PlusIcon },
  search: { stroke: Pika.SearchIcon, solid: Pika.SearchSolidIcon },
  close: { stroke: Pika.MultipleCrossCancelIcon },
  more: { stroke: Pika.ThreeDotsMenuHorizontalIcon },
  edit: { stroke: Pika.PencilEditIcon, solid: Pika.PencilEditSolidIcon },
  trash: { stroke: Pika.DeleteDustbin01Icon, solid: Pika.DeleteDustbin01SolidIcon },
  wallet: { stroke: Pika.WalletIcon },
  receipt: { stroke: Pika.File02Icon, solid: Pika.File02SolidIcon },
  "user-plus": { stroke: Pika.UserPlusIcon, solid: Pika.UserPlusSolidIcon },
  crown: { stroke: Pika.CrownWinnerKingIcon },
  calendar: { stroke: Pika.CalendarIcon, solid: Pika.CalendarCheckSolidIcon },
  clock: { stroke: Pika.ClockIcon },
  camera: { stroke: Pika.CameraIcon },
  image: { stroke: Pika.PhotoImagePlusIcon },
  share: { stroke: Pika.Share01Icon },
  whatsapp: { stroke: Pika.WhatsappIcon, solid: Pika.WhatsappSolidIcon },
  mail: { stroke: Pika.EnvelopeIcon, solid: Pika.EnvelopeSolidIcon },
  lock: { stroke: Pika.LockCloseIcon },
  eye: { stroke: Pika.EyeOnIcon, solid: Pika.EyeOnSolidIcon },
  "eye-off": { stroke: Pika.EyeOffIcon, solid: Pika.EyeOffSolidIcon },
  logout: { stroke: Pika.LogOutRightIcon },
  moon: { stroke: Pika.MoonIcon },
  sun: { stroke: Pika.SunIcon },
  settings: { stroke: Pika.Settings01Icon },
  shield: { stroke: Pika.ShieldCheckIcon, solid: Pika.ShieldCheckSolidIcon },
  alert: { stroke: Pika.AlertCircleIcon, solid: Pika.AlertCircleSolidIcon },
  info: { stroke: Pika.InformationCircleIcon, solid: Pika.InformationCircleSolidIcon },
  refresh: { stroke: Pika.RefreshIcon, solid: Pika.RefreshSolidIcon },
  chart: { stroke: Pika.GraphBarLineIcon },
  pie: { stroke: Pika.Piechart01Icon, solid: Pika.Piechart01SolidIcon },
  trend: { stroke: Pika.GraphTrendLineUpwardIcon },
  tag: { stroke: Pika.TagIcon, solid: Pika.TagSolidIcon },
  link: { stroke: Pika.LinkSlantIcon },
  "arrow-right": { stroke: Pika.ArrowRightIcon },
  "arrow-down": { stroke: Pika.ArrowDownIcon },
  leave: { stroke: Pika.LogOutRightIcon },
  at: { stroke: Pika.AtMarkIcon },
  key: { stroke: Pika.KeyLeftIcon, solid: Pika.KeyLeftSolidIcon },
  heart: { stroke: Pika.HeartIcon, solid: Pika.HeartSolidIcon },
  palette: { stroke: Pika.PaintBrushIcon, solid: Pika.PaintBrushSolidIcon },

  food: { stroke: Pika.CoffeeCup01Icon, solid: Pika.CoffeeCup01SolidIcon },
  transport: { stroke: Pika.CarFrontViewIcon },
  shopping: { stroke: Pika.ShoppingCartIcon },
  healthcare: { stroke: Pika.MedicalCrossIcon, solid: Pika.MedicalCrossSolidIcon },
  utilities: { stroke: Pika.BulbOnIcon },
  entertainment: { stroke: Pika.PlayCircleIcon },
  travel: { stroke: Pika.AirplaneIcon },
  fuel: { stroke: Pika.LightningThunderElectricOnIcon },
  others: { stroke: Pika.GridDashboardCircleIcon },

  cash: { stroke: Pika.WalletIcon },
  online: { stroke: Pika.GlobeIcon, solid: Pika.GlobeSolidIcon },
  card: { stroke: Pika.CreditCardIcon, solid: Pika.CreditCardSolidIcon },
  upi: { stroke: Pika.LightningThunderElectricOnIcon },
};

/** Strokes for the glyphs Pikaicons does not have. */
const DRAWN: Partial<Record<IconName, string[]>> = {
  check: ["M5 12.5l4.5 4.5L19 7.5"],
  play: ["M8 5l11 7-11 7z"],
  pause: ["M9 5v14", "M15 5v14"],
  // Two arrows passing each other: money going one way and coming back.
  settle: ["M4 8h13.5", "M14 4.5L17.5 8 14 11.5", "M20 16H6.5", "M10 12.5L6.5 16l3.5 3.5"],
  // Two heads and shoulders, the front one larger.
  group: [
    "M9 11a3.25 3.25 0 1 0 0-6.5A3.25 3.25 0 0 0 9 11z",
    "M3 19.5c0-3 2.7-5.25 6-5.25s6 2.25 6 5.25",
    "M15.5 4.75a3 3 0 0 1 0 5.75",
    "M17.5 14.5c2.1.5 3.5 2.4 3.5 5",
  ],
  // A pediment over three columns.
  bank: ["M3.5 9.5L12 4.5l8.5 5", "M5 10v7.5", "M10 10v7.5", "M14 10v7.5", "M19 10v7.5", "M3 20h18"],
};

type IconProps = {
  name: IconName;
  size?: number;
  color: string;
  filled?: boolean;
};

export function Icon({ name, size = 22, color, filled = false }: IconProps) {
  const glyph = PIKA[name];
  if (glyph) return <PikaIcon icon={(filled && glyph.solid) || glyph.stroke} size={size} color={color} />;

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {DRAWN[name]?.map((d) => (
        <Path key={d} d={d} stroke={color} strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      ))}
    </Svg>
  );
}
