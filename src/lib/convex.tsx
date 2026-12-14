import { Platform } from "react-native";
import { ConvexAuthProvider, type TokenStorage } from "@convex-dev/auth/react";
import { ConvexQueryClient } from "@convex-dev/react-query";
import { notifyManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ConvexReactClient } from "convex/react";
import * as SecureStore from "expo-secure-store";

import { api } from "@convex/_generated/api";

const CONVEX_URL = process.env.EXPO_PUBLIC_CONVEX_URL;

if (!CONVEX_URL) {
  throw new Error("EXPO_PUBLIC_CONVEX_URL is not set. Add it to .env.local and restart the bundler.");
}

/**
 * The websocket client every query and mutation goes through.
 *
 * Module scope rather than per render: a new client means a new websocket and
 * every subscription torn down and re-established.
 */
export const convex = new ConvexReactClient(CONVEX_URL, { unsavedChangesWarning: false });

/**
 * TanStack's cache in front of Convex's live queries (see useCachedQuery):
 * a query stays subscribed for two minutes after the last screen using it
 * closes, so going back to a screen is instant.
 */
const convexQueryClient = new ConvexQueryClient(convex);

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryKeyHashFn: convexQueryClient.hashFn(),
      queryFn: convexQueryClient.queryFn(),
      gcTime: 2 * 60_000,
    },
  },
});
convexQueryClient.connect(queryClient);

// One Convex update can change several queries; microtasks land them in one render, as convex/react does.
notifyManager.setScheduler(queueMicrotask);

/**
 * Where the session tokens live. The Keychain / Keystore on a phone; on the
 * web Convex Auth's default, localStorage. Without this the native default is
 * memory, and every app restart signs the user out.
 */
const secureStorage: TokenStorage | undefined =
  Platform.OS === "web"
    ? undefined
    : {
        getItem: SecureStore.getItemAsync,
        setItem: SecureStore.setItemAsync,
        removeItem: SecureStore.deleteItemAsync,
      };

export function ConvexProviders({ children }: { children: React.ReactNode }) {
  return (
    <ConvexAuthProvider
      client={convex}
      storage={secureStorage}
      // No OAuth here, so nothing should read sign-in codes off the URL.
      ambientSignIns={[]}
      api={{
        refreshSession: api.auth.refreshSession,
        signOut: api.auth.signOut,
        isAuthenticated: api.auth.isAuthenticated,
      }}
    >
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </ConvexAuthProvider>
  );
}
