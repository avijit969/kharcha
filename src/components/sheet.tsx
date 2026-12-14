import { forwardRef, useCallback } from "react";
import { useWindowDimensions, Text, View } from "react-native";
import BottomSheet, {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetScrollView,
  BottomSheetTextInput,
  BottomSheetView,
  type BottomSheetBackdropProps,
} from "@gorhom/bottom-sheet";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useThemeColors } from "@/lib/theme";

/**
 * The app's bottom sheet.
 *
 * Wraps `BottomSheetModal` rather than re-exporting it, because three things
 * have to be answered the same way every time and are easy to get subtly wrong
 * per-screen: the palette (the library takes style objects, not classNames, so
 * it cannot read Uniwind classes), the backdrop, and the bottom inset.
 *
 * Sizing is left to `enableDynamicSizing`, which is the v5 default: the sheet
 * measures its content and snaps to it. That suits detail sheets, whose height
 * depends entirely on how much the record has in it — a product with no
 * description should not open to the same height as one with ten fields. Pass
 * `snapPoints` only for a sheet that must be a fixed height.
 *
 * Opened by ref, not by a prop:
 *
 *   const sheet = useRef<BottomSheetModal>(null);
 *   sheet.current?.present();   // and .dismiss()
 *
 * A `visible` prop would have to animate on mount, which the library does not
 * do for a component that is not yet in the tree.
 */

export type SheetRef = BottomSheetModal;

/**
 * `enablePanDownToClose` defaults to false in v5, which for a modal means the
 * one gesture every user tries does nothing. Turned on here so no caller has
 * to remember it.
 */
export const Sheet = forwardRef<
  BottomSheetModal,
  {
    children: React.ReactNode;
    /** Fixed heights. Omit to size to the content. */
    snapPoints?: (string | number)[];
    /**
     * Scrolls by default. Opt out only for a sheet that must not — a short one
     * loses nothing by being scrollable, and a caller who guesses wrong about
     * its content height gets silently clipped instead, since `BottomSheetView`
     * has no overflow to scroll once `maxDynamicContentSize` caps the sheet.
     */
    scrollable?: boolean;
    onDismiss?: () => void;
  }
>(function Sheet(
  { children, snapPoints, scrollable = true, onDismiss },
  ref
) {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();

  /* How tall dynamic sizing is allowed to make the sheet.
     This is the right lever, and a `maxHeight` on the scrollable body is not:
     the sheet's height is `containerHeight - min(contentHeight + handleHeight,
     maxDynamicContentSize)`, so capping the body's own frame instead made the
     sheet size itself to the clipped frame — leaving no overflow for the
     ScrollView to scroll, and content simply cut off.
     A share of the window rather than a fixed number, so a tall sheet uses a
     large screen and still fits a small one. */
  const maxContent = Math.round(windowHeight * 0.86) - insets.top;

  // The sheet sits over the home indicator, so its content clears it itself —
  // the safe-area padding screens get does not reach inside a portal.
  const bottomPad = Math.max(insets.bottom, 16) + 8;

  // Tapping the dimmed area closes the sheet. `appearsOnIndex`/
  // `disappearsOnIndex` are what fade it with the sheet rather than snapping
  // it in at full opacity.
  const backdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop
        {...props}
        appearsOnIndex={0}
        disappearsOnIndex={-1}
        opacity={0.4}
        pressBehavior="close"
      />
    ),
    []
  );

  const Body = scrollable ? BottomSheetScrollView : BottomSheetView;

  return (
    <BottomSheetModal
      ref={ref}
      snapPoints={snapPoints}
      enablePanDownToClose
      maxDynamicContentSize={maxContent}
      onDismiss={onDismiss}
      backdropComponent={backdrop}
      backgroundStyle={{ backgroundColor: colors.card }}
      handleIndicatorStyle={{ backgroundColor: colors.mutedForeground }}
      /* Keyboard, answered once for every sheet that holds a field.
         `interactive` lifts the sheet by the keyboard's height, and `restore`
         puts it back on blur — the v5 default, `none`, leaves it hanging over
         a keyboard that is no longer there.
         `adjustPan`, not `adjustResize`, and that pairing is load-bearing:
         BottomSheet.tsx bails out of repositioning entirely when the mode is
         adjustResize and the behavior is interactive, because it expects the
         Android window itself to resize and carry the sheet up. This app mounts
         react-native-keyboard-controller's KeyboardProvider at the root, which
         takes the window edge-to-edge and reports insets itself rather than
         letting it resize — so nothing carried the sheet, and the field sat
         behind the keyboard. On adjustPan the library does the lifting. */
      keyboardBehavior="interactive"
      keyboardBlurBehavior="restore"
      android_keyboardInputMode="adjustPan"
      style={{ overflow: "hidden", borderTopLeftRadius: 24, borderTopRightRadius: 24 }}
    >
      <Body
        contentContainerStyle={
          scrollable ? { paddingBottom: bottomPad } : undefined
        }
      >
        <View
          className="gap-4 px-5 pt-1"
          // A ScrollView takes it on the content container; a plain view has
          // to carry it itself.
          style={scrollable ? undefined : { paddingBottom: bottomPad }}
        >
          {children}
        </View>
      </Body>
    </BottomSheetModal>
  );
});

// --------------------------------------------------------------- sheet parts

/** The sheet's own heading. Screens use `Title`; a sheet is a size down. */
export function SheetTitle({
  children,
  subtitle,
}: {
  children: React.ReactNode;
  subtitle?: string | null;
}) {
  return (
    <View className="gap-0.5">
      <Text className="text-[18px] font-semibold tracking-tight text-foreground">
        {children}
      </Text>
      {subtitle ? (
        <Text className="text-[12.5px] text-muted-foreground">{subtitle}</Text>
      ) : null}
    </View>
  );
}

/**
 * A labelled line of detail.
 *
 * Renders nothing when the value is empty, so a caller can list every field a
 * record might carry without guarding each one — which is the whole reason
 * these sheets exist, since the cards behind them can only show a few.
 */
export function SheetField({
  label,
  value,
  italic = false,
}: {
  label: string;
  value?: string | number | null;
  italic?: boolean;
}) {
  const text = typeof value === "number" ? String(value) : value?.trim();
  if (!text) return null;

  return (
    <View className="gap-1">
      <Text className="text-[10.5px] font-semibold uppercase tracking-widest text-muted-foreground">
        {label}
      </Text>
      <Text
        className={`text-[13.5px] leading-5 text-foreground ${
          italic ? "italic" : ""
        }`}
      >
        {text}
      </Text>
    </View>
  );
}

/** A hairline between groups of fields. */
export function SheetDivider() {
  return <View className="h-px bg-border" />;
}

/**
 * `BottomSheetTextInput`, not `TextInput`: the sheet has to know a field has
 * focus before it can lift itself clear of the keyboard. Re-exported so a
 * screen never has to import the library directly.
 */
export {
  BottomSheet,
  BottomSheetModal,
  BottomSheetScrollView,
  BottomSheetTextInput,
  BottomSheetView,
};
