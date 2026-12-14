import { forwardRef, useImperativeHandle, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import * as Haptics from "expo-haptics";
import { useMutation } from "convex/react";

import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";

import { Button, ChipGroup, ErrorBanner, Field } from "@/components/form";
import { Icon } from "@/components/icons";
import { BottomSheetTextInput, Sheet, SheetTitle, type SheetRef } from "@/components/sheet";
import { Subtle, Tappable } from "@/components/ui";
import { UserAvatar } from "@/components/user-avatar";
import { CATEGORIES, PAYMENT_MODES, category as categoryOf, type Category } from "@/lib/categories";
import { friendlyError } from "@/lib/errors";
import { firstName, money } from "@/lib/format";
import { useThemeColors } from "@/lib/theme";
import type { KharchaItem, Member } from "@/lib/types";
import { showAlert } from "@/lib/alert";

/**
 * Add or edit an expense.
 *
 * The form lives in a child of the sheet, and `BottomSheetModal` mounts its
 * content on `present()` and unmounts it on dismiss — so every opening starts
 * from a fresh form, pre-filled from `editing`, with nothing to reset by hand.
 * It is also keyed on the expense, for a sheet re-presented for another row.
 */

type PaymentMode = (typeof PAYMENT_MODES)[number]["value"];

type Props = {
  khataId: Id<"khatas">;
  members: Member[];
  meId: Id<"users">;
  editing?: KharchaItem | null;
  onDismiss?: () => void;
};

export const KharchaSheet = forwardRef<SheetRef, Props>(function KharchaSheet(
  { khataId, members, meId, editing = null, onDismiss },
  ref
) {
  const sheet = useMergedSheetRef(ref);

  return (
    <Sheet ref={sheet} onDismiss={onDismiss}>
      <KharchaForm
        key={editing?._id ?? "new"}
        khataId={khataId}
        members={members}
        meId={meId}
        editing={editing}
        onDone={() => sheet.current?.dismiss()}
      />
    </Sheet>
  );
});

function KharchaForm({
  khataId,
  members,
  meId,
  editing,
  onDone,
}: {
  khataId: Id<"khatas">;
  members: Member[];
  meId: Id<"users">;
  editing: KharchaItem | null;
  onDone: () => void;
}) {
  const create = useMutation(api.kharchas.create);
  const update = useMutation(api.kharchas.update);
  const remove = useMutation(api.kharchas.remove);

  const [amountText, setAmountText] = useState(editing ? String(editing.amount) : "");
  const [name, setName] = useState(editing?.name ?? "");
  const [category, setCategory] = useState<Category>(categoryOf(editing?.category).value);
  const [paymentMode, setPaymentMode] = useState<PaymentMode>(
    PAYMENT_MODES.find((mode) => mode.value === editing?.paymentMode)?.value ?? "cash"
  );
  // null is "everyone", so a new expense still splits with every member when
  // the member list arrives after the sheet opened.
  const [split, setSplit] = useState<Id<"users">[] | null>(editing ? editing.splitWith : null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const allIds = members.map((member) => member._id);
  // An expense can name someone who has since left; they cannot be split with again.
  const selected = (split ?? allIds).filter((id) => members.length === 0 || allIds.includes(id));

  const amount = parseAmount(amountText);
  const busy = saving || deleting;

  const toggle = (id: Id<"users">) => {
    setError(null);
    if (selected.includes(id)) {
      // At least one person always carries the expense.
      if (selected.length === 1) return;
      setSplit(selected.filter((other) => other !== id));
    } else {
      setSplit([...selected, id]);
    }
  };

  const save = async () => {
    if (!(amount > 0)) return setError("Enter an amount more than zero.");
    if (!name.trim()) return setError("Say what the expense was for.");
    if (selected.length === 0) return setError("Pick at least one person to split it with.");

    setError(null);
    setSaving(true);
    const fields = {
      name: name.trim(),
      amount: round2(amount),
      category,
      paymentMode,
      splitWith: selected,
    };
    try {
      if (editing) await update({ kharchaId: editing._id, ...fields });
      else await create({ khataId, ...fields });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onDone();
    } catch (caught) {
      setError(friendlyError(caught, "Couldn't save the expense. Please try again."));
      setSaving(false);
    }
  };

  const confirmDelete = () => {
    if (!editing) return;
    showAlert("Delete this expense?", `“${editing.name}” will be removed for everyone in the khata.`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          setError(null);
          setDeleting(true);
          try {
            await remove({ kharchaId: editing._id });
            void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            onDone();
          } catch (caught) {
            setError(friendlyError(caught, "Couldn't delete the expense. Please try again."));
            setDeleting(false);
          }
        },
      },
    ]);
  };

  const everyone = members.length > 0 && selected.length === members.length;
  const justMe = selected.length === 1 && selected[0] === meId;

  return (
    <>
      <SheetTitle subtitle={editing ? null : "Split equally between the people you pick."}>
        {editing ? "Edit expense" : "New expense"}
      </SheetTitle>

      <AmountInput
        value={amountText}
        onChange={(text) => {
          setError(null);
          setAmountText(text);
        }}
        autoFocus={!editing}
      />

      <Field
        inSheet
        label="What was it for?"
        placeholder="Dinner, cab, groceries…"
        value={name}
        onChangeText={(text) => {
          setError(null);
          setName(text);
        }}
        maxLength={80}
        returnKeyType="done"
      />

      <View className="gap-2">
        <Label>Category</Label>
        <ChipGroup options={CATEGORIES} value={category} onChange={setCategory} />
      </View>

      <View className="gap-2">
        <Label>Paid via</Label>
        <ChipGroup options={PAYMENT_MODES} value={paymentMode} onChange={setPaymentMode} />
      </View>

      <View className="gap-2">
        <View className="flex-row items-center justify-between">
          <Label>Split with</Label>
          <View className="flex-row gap-1">
            <QuickToggle label="Everyone" active={everyone} onPress={() => setSplit(null)} />
            <QuickToggle label="Just me" active={justMe} onPress={() => setSplit([meId])} />
          </View>
        </View>
        <View className="flex-row flex-wrap gap-2">
          {members.map((member) => (
            <MemberChip
              key={member._id}
              member={member}
              meId={meId}
              selected={selected.includes(member._id)}
              onPress={() => toggle(member._id)}
            />
          ))}
        </View>
        <Subtle>
          {amount > 0 && selected.length > 0
            ? `${money(round2(amount / selected.length))} each · ${selected.length} ${
                selected.length === 1 ? "person" : "people"
              }`
            : `${selected.length} ${selected.length === 1 ? "person" : "people"}`}
        </Subtle>
      </View>

      <ErrorBanner message={error} />

      <View className="gap-2.5">
        <Button
          label={editing ? "Save changes" : "Add expense"}
          busyLabel="Saving…"
          busy={saving}
          disabled={busy}
          onPress={() => void save()}
        />
        {editing ? (
          <Button
            label="Delete expense"
            busyLabel="Deleting…"
            tone="destructive"
            icon="trash"
            busy={deleting}
            disabled={busy}
            onPress={confirmDelete}
          />
        ) : null}
      </View>
    </>
  );
}

// ------------------------------------------------------------- shared parts
// Exported for the settle-up sheet, so both money forms look the same.

/** Rupees, as the person types them: digits and at most two decimals. */
export function cleanAmountText(text: string): string {
  const cleaned = text.replace(/,/g, ".").replace(/[^0-9.]/g, "");
  const [whole, ...rest] = cleaned.split(".");
  const head = whole.replace(/^0+(?=\d)/, "").slice(0, 9);
  return rest.length === 0 ? head : `${head || "0"}.${rest.join("").slice(0, 2)}`;
}

export function parseAmount(text: string): number {
  const value = Number.parseFloat(text);
  return Number.isFinite(value) ? value : 0;
}

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/** The big centred amount at the top of a money sheet. */
export function AmountInput({
  value,
  onChange,
  autoFocus = false,
}: {
  value: string;
  onChange: (text: string) => void;
  autoFocus?: boolean;
}) {
  const colors = useThemeColors();
  // BottomSheetTextInput's ref type is a gesture-wrapped class; only focus() is needed.
  const input = useRef<{ focus: () => void } | null>(null);
  const tone = value ? colors.foreground : colors.mutedForeground;

  return (
    <Pressable
      onPress={() => input.current?.focus()}
      accessible={false}
      className="items-center rounded-3xl bg-muted/60 py-4"
    >
      <View className="flex-row items-center justify-center">
        <Text style={{ color: tone, fontSize: 32 }} className="mr-1 font-semibold">
          ₹
        </Text>
        <BottomSheetTextInput
          ref={input as never}
          value={value}
          onChangeText={(text) => onChange(cleanAmountText(text))}
          placeholder="0"
          placeholderTextColor={colors.mutedForeground}
          keyboardType="decimal-pad"
          autoFocus={autoFocus}
          accessibilityLabel="Amount in rupees"
          style={{
            minWidth: 56,
            maxWidth: 260,
            padding: 0,
            fontSize: 44,
            fontWeight: "600",
            letterSpacing: -0.5,
            color: colors.foreground,
            textAlign: "center",
            fontVariant: ["tabular-nums"],
          }}
        />
      </View>
    </Pressable>
  );
}

/** A person to pick: their avatar, their first name ("You" for me), a check. */
export function MemberChip({
  member,
  meId,
  selected,
  onPress,
  role = "checkbox",
}: {
  member: { _id: Id<"users">; name: string; avatarUrl: string | null };
  meId: Id<"users">;
  selected: boolean;
  onPress: () => void;
  role?: "checkbox" | "radio";
}) {
  const colors = useThemeColors();
  const label = member._id === meId ? "You" : firstName(member.name);
  return (
    <Tappable
      onPress={onPress}
      accessibilityRole={role}
      accessibilityLabel={label}
      accessibilityState={role === "radio" ? { selected } : { checked: selected }}
      className={`h-10 flex-row items-center gap-2 rounded-full border pl-1.5 pr-3 ${
        selected ? "border-primary bg-primary/10" : "border-border bg-card"
      }`}
    >
      <UserAvatar name={member.name} url={member.avatarUrl} size={26} />
      <Text
        numberOfLines={1}
        className={`max-w-28 text-[13px] ${selected ? "font-semibold text-foreground" : "text-muted-foreground"}`}
      >
        {label}
      </Text>
      {selected ? <Icon name="check" size={15} color={colors.primary} /> : null}
    </Tappable>
  );
}

export function Label({ children }: { children: React.ReactNode }) {
  return <Text className="text-[12.5px] font-medium text-foreground">{children}</Text>;
}

function QuickToggle({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      className={`rounded-full px-2.5 py-1 ${active ? "bg-primary/10" : ""}`}
    >
      <Text className={`text-[12px] font-semibold ${active ? "text-primary" : "text-muted-foreground"}`}>
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * The sheet's own ref, also handed to the caller: the form inside dismisses
 * the sheet itself after a save, and the caller still presents it.
 */
export function useMergedSheetRef(forwarded: React.ForwardedRef<SheetRef>) {
  const sheet = useRef<SheetRef>(null);
  useImperativeHandle(forwarded, () => sheet.current as SheetRef, []);
  return sheet;
}
