import { useState } from "react";
import { ScrollView, Text, View } from "react-native";
import Animated from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMutation } from "convex/react";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button, ErrorBanner } from "@/components/form";
import { Icon, type IconName } from "@/components/icons";
import { KhataCover } from "@/components/khata/khata-cover";
import { enter } from "@/components/khata/motion";
import { NavHeader } from "@/components/nav-header";
import { EmptyState, ScreenLoading } from "@/components/states";
import { Badge, Card, Screen, Subtle } from "@/components/ui";
import { UserAvatar } from "@/components/user-avatar";
import { friendlyError } from "@/lib/errors";
import { firstName } from "@/lib/format";
import { useThemeColors } from "@/lib/theme";
import { useCachedQuery } from "@/lib/use-cached-query";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";

/** The screen an invite notification opens: join the khata, or don't. */
export default function InviteScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const inviteId = id as Id<"invites">;
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();

  const invite = useCachedQuery(api.invites.get, { inviteId });
  const respond = useMutation(api.invites.respond);
  const [busy, setBusy] = useState<"accept" | "decline" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const back = () => (router.canGoBack() ? router.back() : router.replace("/"));

  if (invite === undefined) {
    return (
      <Screen>
        <NavHeader title="Invite" />
        <ScreenLoading />
      </Screen>
    );
  }

  if (invite === null) {
    return (
      <Screen>
        <NavHeader title="Invite" />
        <View className="min-h-0 flex-1 justify-center">
          <EmptyState
            icon="mail"
            title="This invite isn't available"
            description="It may have been cancelled, or the khata was deleted."
            action={<Button label="Go back" tone="secondary" icon="back" onPress={back} />}
          />
        </View>
      </Screen>
    );
  }

  const khataId = invite.khata._id;
  const openKhata = () => router.replace(`/khata/${khataId}`);

  const answer = async (accept: boolean) => {
    setBusy(accept ? "accept" : "decline");
    setError(null);
    try {
      await respond({ inviteId, accept });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      if (accept) openKhata();
      else back();
    } catch (caught) {
      setBusy(null);
      setError(friendlyError(caught, "Couldn't answer the invite. Please try again."));
    }
  };

  const inviter = firstName(invite.invitedBy.name);
  const members = invite.khata.memberCount === 1 ? "1 member" : `${invite.khata.memberCount} members`;

  // While answering, the live query flips the status under us; keep the buttons until we navigate.
  const state = busy !== null ? "pending" : !invite.isForMe ? "other" : invite.status;

  return (
    <Screen>
      <NavHeader title="Invite" />
      <ScrollView
        className="min-h-0 flex-1"
        contentContainerClassName="flex-grow justify-center gap-5 px-4 pt-6"
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 16) + 16 }}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View entering={enter(0)}>
          <Card className="gap-0 overflow-hidden p-0">
            <KhataCover name={invite.khata.name} url={invite.khata.coverUrl} height={170} />
            <View className="items-center gap-3 px-5 pb-6">
              <View className="-mt-7 rounded-full border-4 border-card">
                <UserAvatar name={invite.invitedBy.name} url={invite.invitedBy.avatarUrl} size={52} />
              </View>
              <Subtle className="text-center">
                {invite.isForMe ? `${inviter} invited you to join` : `${inviter} sent an invite to`}
              </Subtle>
              <Text className="text-center text-2xl font-semibold tracking-tight text-foreground">
                {invite.khata.name}
              </Text>
              {invite.khata.description ? (
                <Text className="text-center text-[13.5px] leading-5 text-muted-foreground">
                  {invite.khata.description}
                </Text>
              ) : null}
              <View className="flex-row items-center gap-1.5 rounded-full bg-muted px-3 py-1">
                <Icon name="group" size={14} color={colors.mutedForeground} />
                <Text className="text-[12px] font-semibold text-muted-foreground">{members}</Text>
              </View>
            </View>
          </Card>
        </Animated.View>

        <Animated.View entering={enter(1)} className="gap-3">
          {state === "pending" ? (
            <>
              <ErrorBanner message={error} />
              <Button
                label="Accept & join"
                busyLabel="Joining…"
                icon="check"
                busy={busy === "accept"}
                disabled={busy !== null}
                onPress={() => void answer(true)}
              />
              <Button
                label="Decline"
                busyLabel="Declining…"
                tone="secondary"
                busy={busy === "decline"}
                disabled={busy !== null}
                onPress={() => void answer(false)}
              />
              <Subtle className="text-center text-[12px]">
                Once you join, you&apos;ll see its expenses and can split new ones.
              </Subtle>
            </>
          ) : state === "accepted" ? (
            <Outcome
              icon="check"
              tone="success"
              title="You're already in"
              description="You accepted this invite. Chalo, the hisab is waiting."
              action={<Button label="Open khata" icon="arrow-right" onPress={openKhata} />}
            />
          ) : state === "declined" ? (
            <Outcome
              icon="close"
              tone="muted"
              title="You declined this invite"
              description={`Ask ${inviter} to invite you again if you change your mind.`}
              action={<Button label="Go back" tone="secondary" icon="back" onPress={back} />}
            />
          ) : (
            <Outcome
              icon="info"
              tone="muted"
              title="This invite is for someone else"
              description="You're a member of this khata already, so you can open it."
              action={<Button label="Open khata" icon="arrow-right" onPress={openKhata} />}
            />
          )}
        </Animated.View>
      </ScrollView>
    </Screen>
  );
}

function Outcome({
  icon,
  tone,
  title,
  description,
  action,
}: {
  icon: IconName;
  tone: "success" | "muted";
  title: string;
  description: string;
  action: React.ReactNode;
}) {
  const colors = useThemeColors();
  const tint = tone === "success" ? colors.success : colors.mutedForeground;
  return (
    <View className="gap-4">
      <View className="flex-row items-center gap-3 rounded-3xl border border-border bg-card p-4">
        <View style={{ backgroundColor: `${tint}1f` }} className="size-10 items-center justify-center rounded-2xl">
          <Icon name={icon} size={20} color={tint} />
        </View>
        <View className="min-w-0 flex-1">
          <View className="flex-row items-center gap-2">
            <Text className="text-[14.5px] font-semibold text-foreground">{title}</Text>
            {tone === "success" ? <Badge tone="primary">Member</Badge> : null}
          </View>
          <Subtle className="text-[12px]">{description}</Subtle>
        </View>
      </View>
      {action}
    </View>
  );
}
