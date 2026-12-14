import { useEffect, useRef } from "react";
import { Platform } from "react-native";
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { type Href, useRouter } from "expo-router";
import { useMutation } from "convex/react";

import { api } from "@convex/_generated/api";

/** Banners while the app is open, too — an expense added by a friend is worth seeing. */
if (Platform.OS !== "web") {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: true,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

/**
 * Asks for permission and returns this install's Expo push token, or null when
 * there is none to be had: a simulator, the web, a refusal, or a build without
 * an EAS project id. Never throws and never alerts — push is a nicety, and the
 * old app's `alert()` on a simulator was a bug, not a feature.
 */
async function getPushToken(): Promise<string | null> {
  if (Platform.OS === "web" || !Device.isDevice) return null;
  try {
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("default", {
        name: "default",
        // eslint-disable-next-line import/namespace -- the enum is re-exported; the plugin misses it
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: "#fe8e00",
      });
    }
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== "granted") ({ status } = await Notifications.requestPermissionsAsync());
    if (status !== "granted") return null;

    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    if (!projectId) return null;
    return (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  } catch {
    return null;
  }
}

/**
 * Registers this install for push and opens the screen a tapped notification
 * points at. Mounted once, in the signed-in tabs layout.
 *
 * Notifications carry `data.url`, an app route such as "/khata/<id>" or
 * "/invite/<id>" (see convex/push.ts).
 */
export function usePush(): void {
  const router = useRouter();
  const register = useMutation(api.push.register);
  const registered = useRef(false);

  useEffect(() => {
    if (registered.current) return;
    let cancelled = false;
    void (async () => {
      const token = await getPushToken();
      if (cancelled || !token) return;
      try {
        await register({ token, deviceName: Device.deviceName ?? Device.modelName ?? undefined });
        registered.current = true;
      } catch {
        // Not fatal: the next launch tries again.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [register]);

  useEffect(() => {
    // expo-notifications has no web implementation of the response APIs.
    if (Platform.OS === "web") return;

    const go = (data: Record<string, unknown> | undefined) => {
      const url = data?.url;
      if (typeof url === "string" && url.startsWith("/")) router.push(url as Href);
    };

    // A tap that launched the app from cold is not delivered to the listener,
    // so both paths are needed to catch every tap.
    let handledCold = false;
    void Notifications.getLastNotificationResponseAsync().then((response) => {
      if (handledCold || !response) return;
      handledCold = true;
      go(response.notification.request.content.data as Record<string, unknown>);
    });

    const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      go(response.notification.request.content.data as Record<string, unknown>);
    });
    return () => subscription.remove();
  }, [router]);
}
