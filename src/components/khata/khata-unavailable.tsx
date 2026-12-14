import { View } from "react-native";
import { useRouter, type ErrorBoundaryProps } from "expo-router";

import { Button } from "@/components/form";
import { NavHeader } from "@/components/nav-header";
import { EmptyState } from "@/components/states";
import { Screen } from "@/components/ui";
import { friendlyError } from "@/lib/errors";

/**
 * What a khata screen shows when the khata is gone, or the reader is no
 * longer in it — an old notification tapped after leaving, say.
 */
export function KhataUnavailable({
  title = "This khata no longer exists",
  description = "It may have been deleted by an admin.",
  header = "Khata",
}: {
  title?: string;
  description?: string;
  header?: string;
}) {
  const router = useRouter();
  return (
    <Screen>
      <NavHeader title={header} />
      <View className="min-h-0 flex-1 justify-center">
        <EmptyState
          icon="wallet"
          title={title}
          description={description}
          action={
            <Button
              label="Go back"
              tone="secondary"
              icon="back"
              onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
            />
          }
        />
      </View>
    </Screen>
  );
}

/**
 * The khata routes' error boundary. Their queries throw "You are not a member
 * of this khata" for someone who has left or been removed; that is a state to
 * explain, not a crash.
 */
export function KhataErrorBoundary({ error }: ErrorBoundaryProps) {
  return (
    <KhataUnavailable
      title="You can't open this khata"
      description={friendlyError(error, "Something went wrong loading it. Please go back and try again.")}
    />
  );
}
