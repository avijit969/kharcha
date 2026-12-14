import { useState } from "react";
import { ScrollView, Text, View } from "react-native";
import Animated from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMutation } from "convex/react";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/form";
import { KhataErrorBoundary, KhataUnavailable } from "@/components/khata/khata-unavailable";
import { enter } from "@/components/khata/motion";
import { PillButton } from "@/components/khata/pill-button";
import { NavHeader } from "@/components/nav-header";
import { RowListSkeleton } from "@/components/states";
import { Badge, Card, Screen, SectionLabel, Subtle } from "@/components/ui";
import { UserAvatar } from "@/components/user-avatar";
import { friendlyError } from "@/lib/errors";
import { firstName, since } from "@/lib/format";
import type { Member } from "@/lib/types";
import { useCachedQuery } from "@/lib/use-cached-query";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { showAlert } from "@/lib/alert";

export const ErrorBoundary = KhataErrorBoundary;

/** Everyone in the khata, and everyone who has been asked. */
export default function MembersScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const khataId = id as Id<"khatas">;
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const me = useCachedQuery(api.users.me, {});
  const khata = useCachedQuery(api.khatas.get, { khataId });
  const invites = useCachedQuery(api.invites.forKhata, khata ? { khataId } : "skip");

  const removeMember = useMutation(api.khatas.removeMember);
  const cancelInvite = useMutation(api.invites.cancel);
  const [busy, setBusy] = useState<string | null>(null);

  if (khata === null) return <KhataUnavailable header="Members" />;

  const isAdmin = khata?.myRole === "admin";
  const meId = me?._id;

  // Admins first, then by name; you at the top of your own group.
  const members = [...(khata?.members ?? [])].sort(
    (a, b) =>
      (a.role === "admin" ? 0 : 1) - (b.role === "admin" ? 0 : 1) ||
      (a._id === meId ? -1 : b._id === meId ? 1 : 0) ||
      a.name.localeCompare(b.name)
  );

  const confirmRemove = (member: Member) => {
    showAlert(
      `Remove ${firstName(member.name)}?`,
      "They'll lose access to this khata. Their expenses and splits stay in the hisab.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: async () => {
            setBusy(member._id);
            try {
              await removeMember({ khataId, userId: member._id });
              void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            } catch (caught) {
              showAlert("Couldn't remove", friendlyError(caught, "Please try again in a moment."));
            } finally {
              setBusy(null);
            }
          },
        },
      ]
    );
  };

  const cancel = async (inviteId: Id<"invites">) => {
    setBusy(inviteId);
    try {
      await cancelInvite({ inviteId });
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch (caught) {
      showAlert("Couldn't cancel the invite", friendlyError(caught, "Please try again in a moment."));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Screen>
      <NavHeader title="Members" />

      <ScrollView
        className="min-h-0 flex-1"
        contentContainerClassName="gap-5 px-4 pt-4"
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 16) + 16 }}
        showsVerticalScrollIndicator={false}
      >
        {khata === undefined ? (
          <RowListSkeleton rows={4} />
        ) : (
          <>
            <Animated.View entering={enter(0)}>
              <SectionLabel>
                {members.length === 1 ? "1 member" : `${members.length} members`}
              </SectionLabel>
              <Card className="gap-0 overflow-hidden p-0">
                {members.map((member, index) => {
                  const isMe = member._id === meId;
                  return (
                    <View
                      key={member._id}
                      className={`flex-row items-center gap-3 px-4 py-3 ${
                        index === members.length - 1 ? "" : "border-b border-border"
                      }`}
                    >
                      <UserAvatar name={member.name} url={member.avatarUrl} size={40} />
                      <View className="min-w-0 flex-1 gap-0.5">
                        <View className="flex-row items-center gap-1.5">
                          <Text numberOfLines={1} className="shrink text-[14.5px] font-semibold text-foreground">
                            {member.name}
                          </Text>
                          {isMe ? <Badge tone="muted">You</Badge> : null}
                        </View>
                        <Subtle numberOfLines={1} className="text-[12px]">
                          {member.username ? `@${member.username}` : "No username yet"}
                        </Subtle>
                      </View>
                      {member.role === "admin" ? <Badge tone="primary">Admin</Badge> : null}
                      {isAdmin && !isMe ? (
                        <PillButton
                          label="Remove"
                          tone="destructive"
                          busy={busy === member._id}
                          disabled={busy !== null}
                          accessibilityLabel={`Remove ${member.name}`}
                          onPress={() => confirmRemove(member)}
                        />
                      ) : null}
                    </View>
                  );
                })}
              </Card>
            </Animated.View>

            {invites && invites.length > 0 ? (
              <Animated.View entering={enter(1)}>
                <SectionLabel>Invited</SectionLabel>
                <Card className="gap-0 overflow-hidden p-0">
                  {invites.map((invite, index) => {
                    const canCancel = isAdmin || invite.invitedBy._id === meId;
                    return (
                      <View
                        key={invite._id}
                        className={`flex-row items-center gap-3 px-4 py-3 ${
                          index === invites.length - 1 ? "" : "border-b border-border"
                        }`}
                      >
                        <View className="opacity-70">
                          <UserAvatar name={invite.user.name} url={invite.user.avatarUrl} size={40} />
                        </View>
                        <View className="min-w-0 flex-1 gap-0.5">
                          <Text numberOfLines={1} className="text-[14.5px] font-semibold text-foreground">
                            {invite.user.name}
                          </Text>
                          <Subtle numberOfLines={1} className="text-[12px]">
                            Invited by {invite.invitedBy._id === meId ? "you" : firstName(invite.invitedBy.name)} ·{" "}
                            {since(invite._creationTime)}
                          </Subtle>
                        </View>
                        {canCancel ? (
                          <PillButton
                            label="Cancel"
                            tone="secondary"
                            busy={busy === invite._id}
                            disabled={busy !== null}
                            accessibilityLabel={`Cancel the invite to ${invite.user.name}`}
                            onPress={() => void cancel(invite._id)}
                          />
                        ) : (
                          <Badge tone="outline">Pending</Badge>
                        )}
                      </View>
                    );
                  })}
                </Card>
              </Animated.View>
            ) : null}

            <Animated.View entering={enter(2)}>
              <Button
                label="Invite people"
                icon="user-plus"
                onPress={() => router.push(`/khata/${khataId}/invite`)}
              />
            </Animated.View>
          </>
        )}
      </ScrollView>
    </Screen>
  );
}
