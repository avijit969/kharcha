import { forwardRef, useState } from "react";
import { Text, View } from "react-native";
import * as Haptics from "expo-haptics";
import { useMutation } from "convex/react";

import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";

import { Button, ChipGroup, ErrorBanner, Field } from "@/components/form";
import { Icon } from "@/components/icons";
import {
  AmountInput,
  Label,
  MemberChip,
  parseAmount,
  round2,
  useMergedSheetRef,
} from "@/components/kharcha/kharcha-sheet";
import { Sheet, SheetTitle, type SheetRef } from "@/components/sheet";
import { SETTLE_MODES } from "@/lib/categories";
import { friendlyError } from "@/lib/errors";
import { firstName, money } from "@/lib/format";
import { useThemeColors } from "@/lib/theme";
import type { Member, SettlePreset } from "@/lib/types";

/**
 * Record a repayment between two members.
 *
 * Like the expense sheet, the form is a child the modal mounts on `present()`,
 * so each opening starts from the defaults (I paid the first other member) or
 * from `preset`, e.g. a "settle up" tap on a debt row.
 */

type SettleMode = (typeof SETTLE_MODES)[number]["value"];

type Props = {
  khataId: Id<"khatas">;
  members: Member[];
  meId: Id<"users">;
  preset?: SettlePreset | null;
  onDismiss?: () => void;
};

export const SettleSheet = forwardRef<SheetRef, Props>(function SettleSheet(
  { khataId, members, meId, preset = null, onDismiss },
  ref
) {
  const sheet = useMergedSheetRef(ref);
  return (
    <Sheet ref={sheet} onDismiss={onDismiss}>
      <SettleForm
        key={preset ? `${preset.fromId}:${preset.toId}:${preset.amount}` : "blank"}
        khataId={khataId}
        members={members}
        meId={meId}
        preset={preset}
        onDone={() => sheet.current?.dismiss()}
      />
    </Sheet>
  );
});

function SettleForm({
  khataId,
  members,
  meId,
  preset,
  onDone,
}: {
  khataId: Id<"khatas">;
  members: Member[];
  meId: Id<"users">;
  preset: SettlePreset | null;
  onDone: () => void;
}) {
  const colors = useThemeColors();
  const create = useMutation(api.settlements.create);

  const [amountText, setAmountText] = useState(preset ? String(round2(preset.amount)) : "");
  // null falls back to the defaults, which depend on members that may still be loading.
  const [payerPick, setPayerPick] = useState<Id<"users"> | null>(preset?.fromId ?? null);
  const [payeePick, setPayeePick] = useState<Id<"users"> | null>(preset?.toId ?? null);
  const [mode, setMode] = useState<SettleMode>("cash");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const payer = payerPick ?? meId;
  const payee = payeePick ?? members.find((member) => member._id !== payer)?._id ?? null;
  const amount = parseAmount(amountText);

  const nameOf = (id: Id<"users"> | null, subject: boolean) => {
    if (id === meId) return subject ? "You" : "you";
    return firstName(members.find((member) => member._id === id)?.name);
  };

  // Picking the other side's person swaps the two, rather than leaving a
  // payment from someone to themselves.
  const pickPayer = (id: Id<"users">) => {
    setError(null);
    if (id === payee) setPayeePick(payer);
    setPayerPick(id);
  };
  const pickPayee = (id: Id<"users">) => {
    setError(null);
    if (id === payer) setPayerPick(payee ?? meId);
    setPayeePick(id);
  };

  const save = async () => {
    if (!(amount > 0)) return setError("Enter an amount more than zero.");
    if (!payee) return setError("Pick who was paid.");
    if (payer === payee) return setError("Someone can't pay themselves — pick two different people.");

    setError(null);
    setSaving(true);
    try {
      await create({
        khataId,
        payerId: payer,
        payeeId: payee,
        amount: round2(amount),
        paymentMode: mode,
        note: note.trim() || undefined,
      });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onDone();
    } catch (caught) {
      setError(friendlyError(caught, "Couldn't record the payment. Please try again."));
      setSaving(false);
    }
  };

  const ready = amount > 0 && payee !== null && payer !== payee;

  return (
    <>
      <SheetTitle subtitle="Money paid back outside the app, so the hisab stays straight.">
        Record a payment
      </SheetTitle>

      <AmountInput
        value={amountText}
        onChange={(text) => {
          setError(null);
          setAmountText(text);
        }}
        autoFocus={!preset}
      />

      <View className="gap-2">
        <Label>Paid by</Label>
        <PeopleRow members={members} meId={meId} value={payer} onChange={pickPayer} />
      </View>

      <View className="items-center">
        <View className="size-9 items-center justify-center rounded-full bg-accent">
          <Icon name="arrow-down" size={17} color={colors.primary} />
        </View>
      </View>

      <View className="gap-2">
        <Label>Paid to</Label>
        <PeopleRow members={members} meId={meId} value={payee} onChange={pickPayee} />
      </View>

      <View className="gap-2">
        <Label>Paid via</Label>
        <ChipGroup options={SETTLE_MODES} value={mode} onChange={setMode} />
      </View>

      <Field
        inSheet
        label="Note (optional)"
        placeholder="e.g. Goa trip share"
        value={note}
        onChangeText={setNote}
        maxLength={140}
        returnKeyType="done"
      />

      <ErrorBanner message={error} />

      <View className="gap-2.5">
        {ready ? (
          <Text className="text-center text-[13.5px] text-muted-foreground">
            <Text className="font-semibold text-foreground">{nameOf(payer, true)}</Text>
            {" paid "}
            <Text className="font-semibold text-foreground">{nameOf(payee, false)}</Text>{" "}
            <Text className="font-semibold text-primary">{money(round2(amount))}</Text>
          </Text>
        ) : null}
        <Button
          label="Record payment"
          busyLabel="Saving…"
          icon="settle"
          busy={saving}
          onPress={() => void save()}
        />
      </View>
    </>
  );
}

function PeopleRow({
  members,
  meId,
  value,
  onChange,
}: {
  members: Member[];
  meId: Id<"users">;
  value: Id<"users"> | null;
  onChange: (id: Id<"users">) => void;
}) {
  return (
    <View accessibilityRole="radiogroup" className="flex-row flex-wrap gap-2">
      {members.map((member) => (
        <MemberChip
          key={member._id}
          member={member}
          meId={meId}
          role="radio"
          selected={member._id === value}
          onPress={() => onChange(member._id)}
        />
      ))}
    </View>
  );
}
