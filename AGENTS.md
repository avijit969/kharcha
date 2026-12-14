<!-- convex-ai-start -->

This project uses [Convex](https://convex.dev) as its backend.

When working on Convex code, **always read
`convex/_generated/ai/guidelines.md` first** for important guidelines on
how to correctly use Convex APIs and patterns. The file contains rules that
override what you may have learned about Convex from training data.

Convex agent skills for common tasks can be installed by running
`npx convex ai-files install`.

<!-- convex-ai-end -->

# Kharcha

Group expense tracking (a *khata* is a shared ledger, a *kharcha* an expense
split among its members, a *settlement* a repayment). Expo SDK 58, Expo Router
in `src/app`, Convex in `convex/`. The UI follows Magic Agent's design system
(`../../../development/magic-agent/magic-agent-app`) in Kharcha's orange.

Read the exact versioned docs at https://docs.expo.dev/versions/v58.0.0/
before writing Expo code.

# Packages

Use **bun** — `bun add <pkg>`, never npm or yarn. After adding anything, run
`bunx expo install --check` and pin whatever it names.

# Imports

- `@/…` is `src/…`; `@/assets/…` is `assets/…`; `@convex/…` is `convex/…`
  (`import { api } from "@convex/_generated/api"`,
  `import type { Id, Doc } from "@convex/_generated/dataModel"`).
- No Supabase, no Redux. Convex is the only source of data; component state
  is React state.

# Styling

- **Uniwind** (Tailwind v4 for React Native). Style with `className`, using
  the theme tokens from `src/global.css`: `bg-background`, `bg-card`,
  `text-foreground`, `text-muted-foreground`, `bg-primary`,
  `text-primary-foreground`, `bg-accent`, `border-border`, `text-destructive`,
  `text-success`, and opacity forms like `bg-primary/10`. Never hard-code a
  hex in a className and never use `StyleSheet.create` for colours.
- Where a prop needs a colour value (SVG, charts, gradients, `ActivityIndicator`,
  placeholderTextColor) read `useThemeColors()` from `@/lib/theme`.
- Category colours and icons: `CATEGORIES`, `category()`, `PAYMENT_MODES`,
  `SETTLE_MODES` from `@/lib/categories`.
- Typography scale used throughout (from Magic Agent): screen title
  `text-2xl font-semibold tracking-tight`; card title `text-[15px]
  font-semibold`; body `text-[13.5px]`; secondary `Subtle` (13px muted);
  section label `SectionLabel` (11px uppercase tracking-widest).
- Cards: `Card` (rounded-3xl, border, bg-card, p-4). Buttons and fields are
  48px tall with `rounded-2xl`.

# Primitives — use these, don't re-invent them

- `src/components/ui.tsx`: `Screen` (every screen's root), `ScreenScroll`
  (tab screens' scroller: safe-area top + room under the floating tab bar),
  `Card`, `Title`, `Subtle`, `SectionLabel`, `Badge`, `Tappable` (pressable
  that dips on touch — layout classes for the parent go on
  `containerClassName`), `Segmented`, `PillTabs`, `Row`, `Divider`,
  `useEndReached`.
- `src/components/form.tsx`: `Button`, `IconButton`, `Field`, `ErrorBanner`,
  `ChipGroup`.
- `src/components/states.tsx`: `Skeleton`, `SkeletonLine`, `CardListSkeleton`,
  `RowListSkeleton`, `DashboardSkeleton`, `ScreenLoading`, `PageFooter`,
  `EmptyState`.
- `src/components/icons.tsx`: `Icon` with an `IconName` (add new names there,
  from `@pikaicons/core-free` or a drawn path — check the export exists).
- `src/components/user-avatar.tsx`: `UserAvatar`, `AvatarStack`.
- `src/components/nav-header.tsx` (+ `.ios.tsx`): `NavHeader` — the header of
  every pushed (non-tab) screen. On iOS it configures the native stack header.
- `src/components/settings-list.tsx`: `Group`, `SettingRow`, `IconTile`, `TINT`.
- `src/lib/format.ts`: `money`, `moneyWhole`, `moneyCompact`, `day`,
  `dayTime`, `time`, `dayHeading`, `since`, `greeting`, `firstName`.
- `src/lib/errors.ts`: `friendlyError(error, fallback)` for any caught error.
- Motion: `react-native-reanimated` entering animations as Magic Agent uses
  them, e.g. `FadeInDown.delay(60 + index * 70).duration(420)` for a
  screen's sections. Haptics via `expo-haptics` on meaningful actions (save,
  delete, settle) only.

# Queries

Read Convex with `useCachedQuery` from `@/lib/use-cached-query`, not
`useQuery` from `convex/react`. Same contract as Convex's hook (`"skip"`,
`undefined` while loading, errors thrown) but kept in TanStack Query's cache
for two minutes after the last screen using it closes, so going back is
instant. Paginated lists use `usePages` from `@/lib/use-pages` with
`{ cache: true }`. Mutations and actions stay on `useMutation`/`useAction`
from `convex/react`.

Convex bills database I/O. A live query re-runs whenever anything it read
changes, so for reports and stats over a period (`api.stats.*`) fetch once
with `useConvex().query(...)` (re-fetch on pull-to-refresh and when the
window changes) rather than subscribing.

# Bottom sheets

Use **`@gorhom/bottom-sheet` v5** through `src/components/sheet.tsx` —
`Sheet`, `SheetTitle`, `SheetField`, `SheetDivider`. Never `Modal`, a custom
Reanimated sheet, or expo-router modal presentation for sheet-shaped UI.

Open a sheet **by ref**, never with a `visible` prop:

```tsx
const sheet = useRef<SheetRef>(null);
sheet.current?.present();   // and .dismiss()
```

- Render **one sheet per record type, outside the list**, and hold the tapped
  row in state.
- Keep the sheet **above the component that unmounts**.
- Let it size to its content; pass `snapPoints` only for a fixed height.
- Inside a sheet use `BottomSheetTextInput` (or `<Field inSheet />`), not
  `TextInput`, so the sheet lifts clear of the keyboard.
- Confirmations ("Delete this expense?") use `showAlert` from `@/lib/alert`
  (Cancel + one destructive button), not a custom modal. Never call
  `Alert.alert` directly: it does nothing on web.

# Keyboard

Use **`react-native-keyboard-controller`**: `KeyboardAvoidingView` (same props,
no platform check on `behavior`) or `KeyboardAwareScrollView` for long forms.
Never `KeyboardAvoidingView` from `react-native`. `KeyboardProvider` is in the
root layout.

# Layout

`flex-1` alone is not enough for a container that holds a scroller: use
`Screen` (which carries `min-h-0 flex-1`) rather than a bare
`<View className="flex-1">`. Lists of unknown length use `FlatList` (or
`ScreenScroll` + `onEndReached` for tab screens).

# Feedback

No `ToastAndroid` (Android-only) and no `console.log`. Show errors with
`ErrorBanner` in forms/sheets or `showAlert` for one-off failures; success
is shown by the UI changing (live queries update it) plus a light haptic.

# Git

Short conventional commit messages (`feat: …`, `fix: …`); don't mention
Claude in commit messages.
