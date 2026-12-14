import { forwardRef, useImperativeHandle, useRef } from "react";

import { Sheet, SheetTitle, type SheetRef } from "@/components/sheet";
import { SettingRow, TINT } from "@/components/settings-list";
import { Card } from "@/components/ui";

export type KhataOption = "edit" | "members" | "invite" | "settlements" | "leave" | "delete";

/**
 * The khata's "more" menu. The chosen action runs once the sheet has finished
 * closing, so a second sheet or an alert opens over the screen rather than
 * fighting this one on its way out.
 */
export const KhataOptionsSheet = forwardRef<
  SheetRef,
  { name: string; isAdmin: boolean; memberCount: number; onSelect: (option: KhataOption) => void }
>(function KhataOptionsSheet({ name, isAdmin, memberCount, onSelect }, ref) {
  const sheet = useRef<SheetRef>(null);
  const pending = useRef<KhataOption | null>(null);
  useImperativeHandle(ref, () => sheet.current as SheetRef, []);

  const choose = (option: KhataOption) => {
    pending.current = option;
    sheet.current?.dismiss();
  };

  return (
    <Sheet
      ref={sheet}
      onDismiss={() => {
        const option = pending.current;
        pending.current = null;
        if (option) onSelect(option);
      }}
    >
      <SheetTitle subtitle={isAdmin ? "You are an admin of this khata" : undefined}>{name}</SheetTitle>

      <Card className="gap-0 overflow-hidden p-0">
        {isAdmin ? (
          <SettingRow
            icon="edit"
            tint={TINT.orange}
            title="Edit details"
            subtitle="Name, description and cover"
            onPress={() => choose("edit")}
          />
        ) : null}
        <SettingRow
          icon="group"
          tint={TINT.blue}
          title="Members"
          subtitle={memberCount === 1 ? "Just you so far" : `${memberCount} people`}
          onPress={() => choose("members")}
        />
        <SettingRow
          icon="user-plus"
          tint={TINT.green}
          title="Invite people"
          subtitle="Search by name or username"
          onPress={() => choose("invite")}
        />
        <SettingRow
          icon="settle"
          tint={TINT.violet}
          title="Settlement history"
          subtitle="Every repayment, who paid whom"
          onPress={() => choose("settlements")}
          last
        />
      </Card>

      <Card className="gap-0 overflow-hidden p-0">
        <SettingRow
          icon="leave"
          tint={TINT.amber}
          title="Leave khata"
          subtitle="You can be invited back later"
          onPress={() => choose("leave")}
          last={!isAdmin}
        />
        {isAdmin ? (
          <SettingRow
            icon="trash"
            tint={TINT.rose}
            title="Delete khata"
            subtitle="Removes every expense for everyone"
            onPress={() => choose("delete")}
            last
          />
        ) : null}
      </Card>
    </Sheet>
  );
});
