import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

/**
 * Key/value storage, per platform.
 *
 * expo-secure-store has no web implementation at all — its web module is
 * literally `export default {}`, so calling setItemAsync in a browser throws
 * "setValueWithKeyAsync is not a function". So web goes to localStorage.
 *
 * The session token is the sensitive caller here, so that difference matters.
 * That is a real difference in protection, not just plumbing. On iOS and
 * Android the token sits in the Keychain / Keystore, encrypted and outside the
 * app's own storage. In a browser there is no equivalent: localStorage is
 * readable by any script on the origin. It is the same exposure the web console
 * already accepts for its session cookie, and the alternative is the app not
 * working on web at all — but it is worth knowing which one you are on.
 *
 * Every path degrades to "no stored session" rather than throwing. A failure to
 * read a token should send someone to the login screen, never take the app
 * down: private browsing, cleared site data and a locked keystore all land
 * here.
 */

const isWeb = Platform.OS === "web";

/** Guarded: `window` is absent during static prerendering. */
function webStorage(): Storage | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    // Some browsers throw on the property access itself when site data is
    // blocked, rather than on the read.
    return null;
  }
}

export async function readValue(key: string): Promise<string | null> {
  try {
    if (isWeb) return webStorage()?.getItem(key) ?? null;
    return await SecureStore.getItemAsync(key);
  } catch {
    return null;
  }
}

export async function writeValue(key: string, value: string): Promise<void> {
  try {
    if (isWeb) {
      webStorage()?.setItem(key, value);
      return;
    }
    await SecureStore.setItemAsync(key, value);
  } catch {
    // Not fatal: the sign-in itself succeeded and the session is live in
    // memory. It just will not survive a restart, which is better than
    // refusing to sign in.
  }
}

export async function deleteValue(key: string): Promise<void> {
  try {
    if (isWeb) {
      webStorage()?.removeItem(key);
      return;
    }
    await SecureStore.deleteItemAsync(key);
  } catch {
    // Already gone, or unreachable. Either way there is nothing to undo.
  }
}
