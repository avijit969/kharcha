import { useState } from "react";
import { Text, View } from "react-native";
import * as Haptics from "expo-haptics";
import { useMutation } from "convex/react";
import type { FunctionReturnType } from "convex/server";

import { Subtle, Tappable } from "@/components/ui";
import { friendlyError } from "@/lib/errors";
import { firstName, since } from "@/lib/format";
import { api } from "@convex/_generated/api";

import { KhataCover } from "./khata-cover";
import { PillButton } from "./pill-button";
import { showAlert } from "@/lib/alert";

export type PendingInvite = FunctionReturnType<typeof api.invites.mine>[number];

/**
 * A pending invite on Home: whose khata, who asked, and the answer right
 * there, without opening anything. Tapping the card itself opens the full
 * invite screen.
 */
export function InviteCard({ invite, onOpen }: { invite: PendingInvite; onOpen: () => void }) {
  const respond = useMutation(api.invites.respond);
  const [busy, setBusy] = useState<"accept" | "decline" | null>(null);

  const answer = async (accept: boolean) => {
    setBusy(accept ? "accept" : "decline");
    try {
      await respond({ inviteId: invite._id, accept });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      // The live list drops the invite, and this card with it.
    } catch (caught) {
      setBusy(null);
      showAlert(
        accept ? "Couldn't join" : "Couldn't decline",
        friendlyError(caught, "Please try again in a moment.")
      );
    }
  };

  return (
    <Tappable
      onPress={onOpen}
      accessibilityRole="button"
      accessibilityLabel={`${invite.invitedBy.name} invited you to ${invite.khata.name}`}
      className="gap-3 rounded-3xl border border-primary/25 bg-card p-3"
    >
      <View className="flex-row items-center gap-3">
        <View className="overflow-hidden rounded-2xl">
          <KhataCover name={invite.khata.name} url={invite.khata.coverUrl} width={52} height={52} radius={16} />
        </View>
        <View className="min-w-0 flex-1 gap-0.5">
          <Text numberOfLines={1} className="text-[14.5px] font-semibold text-foreground">
            {invite.khata.name}
          </Text>
          <Subtle numberOfLines={1} className="text-[12px]">
            {firstName(invite.invitedBy.name)} invited you · {since(invite._creationTime)}
          </Subtle>
        </View>
      </View>
      <View className="flex-row justify-end gap-2">
        <PillButton
          label="Decline"
          tone="secondary"
          busy={busy === "decline"}
          disabled={busy !== null}
          onPress={() => void answer(false)}
        />
        <PillButton
          label="Accept"
          icon="check"
          busy={busy === "accept"}
          disabled={busy !== null}
          onPress={() => void answer(true)}
        />
      </View>
    </Tappable>
  );
}
