import { useEffect, useState } from "react";
import { FlatList, Pressable, Text, View } from "react-native";
import * as Haptics from "expo-haptics";
import { useLocalSearchParams } from "expo-router";
import { useMutation } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Field } from "@/components/form";
import { Icon } from "@/components/icons";
import { KhataErrorBoundary } from "@/components/khata/khata-unavailable";
import { PillButton } from "@/components/khata/pill-button";
import { NavHeader } from "@/components/nav-header";
import { EmptyState, RowListSkeleton } from "@/components/states";
import { Screen, Subtle } from "@/components/ui";
import { UserAvatar } from "@/components/user-avatar";
import { friendlyError } from "@/lib/errors";
import { useThemeColors } from "@/lib/theme";
import { useCachedQuery } from "@/lib/use-cached-query";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { showAlert } from "@/lib/alert";

export const ErrorBoundary = KhataErrorBoundary;

type Result = FunctionReturnType<typeof api.users.search>[number];

const DEBOUNCE_MS = 300;

/** Find people on Kharcha and invite them into this khata. */
export default function InviteScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const khataId = id as Id<"khatas">;
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();

  const [text, setText] = useState("");
  const [term, setTerm] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setTerm(text.trim()), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [text]);

  const searching = term.length >= 2;
  const fresh = useCachedQuery(api.users.search, searching ? { term, khataId } : "skip");

  // Keep the last answer on screen while the next term loads, so the list
  // changes in place instead of flashing to a skeleton on every keystroke.
  const [held, setHeld] = useState<Result[] | undefined>(undefined);
  if (fresh !== undefined && fresh !== held) setHeld(fresh);
  const results = searching ? (fresh ?? held) : undefined;

  const send = useMutation(api.invites.send);
  const [sending, setSending] = useState<Id<"users"> | null>(null);
  // Shown as invited at once; the live search confirms it a moment later.
  const [sent, setSent] = useState<Set<Id<"users">>>(new Set());

  const invite = async (user: Result) => {
    setSending(user._id);
    try {
      await send({ khataId, userId: user._id });
      setSent((previous) => new Set(previous).add(user._id));
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (caught) {
      showAlert("Couldn't send the invite", friendlyError(caught, "Please try again in a moment."));
    } finally {
      setSending(null);
    }
  };

  return (
    <Screen>
      <NavHeader title="Invite people" />

      <View className="px-4 pb-2 pt-4">
        <Field
          icon="search"
          value={text}
          onChangeText={setText}
          placeholder="Name, @username or email"
          autoFocus
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          trailing={
            text.length > 0 ? (
              <Pressable
                onPress={() => setText("")}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Clear the search"
              >
                <Icon name="close" size={16} color={colors.mutedForeground} />
              </Pressable>
            ) : null
          }
        />
      </View>

      {!searching ? (
        <EmptyState
          icon="user-plus"
          title="Search by name or username"
          description="Find your friends on Kharcha and invite them to split here. They'll get a notification to join."
        />
      ) : results === undefined ? (
        <View className="px-4 pt-2">
          <RowListSkeleton rows={3} />
        </View>
      ) : results.length === 0 ? (
        <EmptyState
          icon="search"
          title="No one found"
          description={`Nobody matches "${term}". Check the spelling, or ask them to sign up for Kharcha first.`}
        />
      ) : (
        <FlatList
          data={results}
          keyExtractor={(user) => user._id}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          className="min-h-0 flex-1"
          contentContainerClassName="px-4 pt-2"
          contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 16) + 16 }}
          renderItem={({ item, index }) => {
            const status = sent.has(item._id) && item.status === "none" ? "invited" : item.status;
            return (
              <View
                className={`flex-row items-center gap-3 border-x border-border bg-card px-4 py-3 ${
                  index === 0 ? "rounded-t-3xl border-t" : ""
                } ${index === results.length - 1 ? "rounded-b-3xl border-b" : "border-b"}`}
              >
                <UserAvatar name={item.name} url={item.avatarUrl} size={40} />
                <View className="min-w-0 flex-1 gap-0.5">
                  <Text numberOfLines={1} className="text-[14.5px] font-semibold text-foreground">
                    {item.name}
                  </Text>
                  <Subtle numberOfLines={1} className="text-[12px]">
                    {item.username ? `@${item.username}` : "No username yet"}
                  </Subtle>
                </View>
                {status === "member" ? (
                  <PillButton label="Member" tone="muted" disabled onPress={() => {}} />
                ) : status === "invited" ? (
                  <PillButton label="Invited" icon="check" tone="muted" disabled onPress={() => {}} />
                ) : (
                  <PillButton
                    label="Invite"
                    icon="plus"
                    busy={sending === item._id}
                    disabled={sending !== null}
                    accessibilityLabel={`Invite ${item.name}`}
                    onPress={() => void invite(item)}
                  />
                )}
              </View>
            );
          }}
        />
      )}
    </Screen>
  );
}
