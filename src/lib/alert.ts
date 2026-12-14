import { Alert, Platform, type AlertButton } from "react-native";

/**
 * `Alert.alert`, but also on web, where react-native-web's Alert does
 * nothing. There a message becomes `window.alert`, and Cancel + one action
 * becomes `window.confirm` (OK runs the action). Use this, not `Alert.alert`.
 */
export function showAlert(title: string, message?: string, buttons?: AlertButton[]): void {
  if (Platform.OS !== "web") {
    Alert.alert(title, message, buttons);
    return;
  }
  const text = message ? `${title}\n\n${message}` : title;
  const cancel = buttons?.find((b) => b.style === "cancel");
  const actions = buttons?.filter((b) => b !== cancel) ?? [];
  if (actions.length === 0 || (actions.length === 1 && cancel === undefined)) {
    window.alert(text);
    actions[0]?.onPress?.();
    cancel?.onPress?.();
    return;
  }
  // The last action is the one the dialog is asking about.
  const action = actions[actions.length - 1];
  if (window.confirm(text)) action.onPress?.();
  else cancel?.onPress?.();
}
