import { Easing, FadeInDown } from "react-native-reanimated";

/** Magic Agent's ease-out: quick to arrive, slow to settle. */
export const EASE_OUT = Easing.bezier(0.22, 1, 0.36, 1);

/**
 * A screen section's entrance, staggered by its place on the screen. Capped,
 * so the tenth card of a long list does not wait a second to appear.
 */
export const enter = (index: number) =>
  FadeInDown.delay(60 + Math.min(index, 8) * 70).duration(420).easing(EASE_OUT);
