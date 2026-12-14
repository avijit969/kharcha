import { forwardRef, useImperativeHandle, useRef, useState } from "react";
import { Text, View } from "react-native";
import { Image } from "expo-image";
import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { useMutation } from "convex/react";

import { Button, ErrorBanner, Field } from "@/components/form";
import { Icon } from "@/components/icons";
import { Sheet, SheetTitle, type SheetRef } from "@/components/sheet";
import { Tappable } from "@/components/ui";
import { friendlyError } from "@/lib/errors";
import { useThemeColors } from "@/lib/theme";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";

export type EditableKhata = {
  _id: Id<"khatas">;
  name: string;
  description: string | null;
  coverUrl: string | null;
};

type Props = {
  /** The khata to edit; omit (or null) to create a new one. */
  khata?: EditableKhata | null;
  onSaved?: (id: Id<"khatas">) => void;
};

type Picked = { uri: string; mimeType?: string | null };

/**
 * Create or edit a khata: a cover photo, a name and a line about it.
 *
 * The form is its own component inside the sheet, because the sheet unmounts
 * its content when dismissed — so every opening starts from the khata as it
 * is now, and a half-typed name from last time never comes back.
 */
export const KhataFormSheet = forwardRef<SheetRef, Props>(function KhataFormSheet(
  { khata, onSaved },
  ref
) {
  const sheet = useRef<SheetRef>(null);
  useImperativeHandle(ref, () => sheet.current as SheetRef, []);

  return (
    <Sheet ref={sheet}>
      <KhataForm khata={khata ?? null} onSaved={onSaved} close={() => sheet.current?.dismiss()} />
    </Sheet>
  );
});

function KhataForm({
  khata,
  onSaved,
  close,
}: {
  khata: EditableKhata | null;
  onSaved?: (id: Id<"khatas">) => void;
  close: () => void;
}) {
  const colors = useThemeColors();
  const router = useRouter();
  const generateUploadUrl = useMutation(api.files.generateUploadUrl);
  const create = useMutation(api.khatas.create);
  const update = useMutation(api.khatas.update);

  const [name, setName] = useState(khata?.name ?? "");
  const [description, setDescription] = useState(khata?.description ?? "");
  const [picked, setPicked] = useState<Picked | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const editing = khata !== null;
  const preview = picked?.uri ?? khata?.coverUrl ?? null;

  const pick = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [16, 9],
        quality: 0.7,
      });
      if (!result.canceled && result.assets[0]) {
        setPicked({ uri: result.assets[0].uri, mimeType: result.assets[0].mimeType });
      }
    } catch (caught) {
      setError(friendlyError(caught, "Couldn't open your photos. Please try again."));
    }
  };

  const upload = async (asset: Picked): Promise<Id<"_storage">> => {
    const url = await generateUploadUrl();
    const blob = await (await fetch(asset.uri)).blob();
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": asset.mimeType ?? "image/jpeg" },
      body: blob,
    });
    if (!response.ok) throw new Error(`Upload failed with ${response.status}`);
    const { storageId } = (await response.json()) as { storageId: Id<"_storage"> };
    return storageId;
  };

  const save = async () => {
    const cleanName = name.trim();
    if (!cleanName) {
      setError("Give your khata a name first.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const coverImageId = picked ? await upload(picked) : undefined;
      if (khata) {
        await update({
          khataId: khata._id,
          name: cleanName,
          // An empty string clears it; the backend leaves it alone only when omitted.
          description: description.trim(),
          coverImageId,
        });
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        onSaved?.(khata._id);
        close();
      } else {
        const id = await create({
          name: cleanName,
          description: description.trim() || undefined,
          coverImageId,
        });
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        onSaved?.(id);
        close();
        router.push(`/khata/${id}`);
      }
    } catch (caught) {
      setError(
        friendlyError(caught, editing ? "Couldn't save your changes. Please try again." : "Couldn't create the khata. Please try again.")
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <SheetTitle
        subtitle={
          editing
            ? "Change the name, the line about it or the cover."
            : "A shared hisab for a trip, a flat, or the chai fund."
        }
      >
        {editing ? "Edit khata" : "New khata"}
      </SheetTitle>

      <Tappable
        onPress={pick}
        disabled={busy}
        accessibilityRole="button"
        accessibilityLabel={preview ? "Change the cover photo" : "Add a cover photo"}
        className={`aspect-video items-center justify-center overflow-hidden rounded-3xl ${
          preview ? "" : "border border-dashed border-border bg-sunken"
        }`}
      >
        {preview ? (
          <>
            <Image source={{ uri: preview }} style={{ width: "100%", height: "100%" }} contentFit="cover" transition={200} />
            <View className="absolute bottom-3 right-3 flex-row items-center gap-1.5 rounded-full bg-card/90 px-3 py-1.5">
              <Icon name="camera" size={14} color={colors.foreground} />
              <Text className="text-[12px] font-semibold text-foreground">Change</Text>
            </View>
          </>
        ) : (
          <View className="items-center gap-2">
            <View className="size-12 items-center justify-center rounded-2xl bg-accent">
              <Icon name="image" size={22} color={colors.primary} />
            </View>
            <Text className="text-[13.5px] font-semibold text-foreground">Add a cover photo</Text>
            <Text className="text-[12px] text-muted-foreground">Optional · shown on the khata card</Text>
          </View>
        )}
      </Tappable>

      <Field
        inSheet
        label="Name"
        icon="wallet"
        value={name}
        onChangeText={(text) => {
          setName(text);
          if (error) setError(null);
        }}
        placeholder="Goa trip, Flat 302, Office lunch…"
        maxLength={60}
        returnKeyType="next"
        editable={!busy}
      />
      <Field
        inSheet
        label="Description"
        icon="info"
        value={description}
        onChangeText={setDescription}
        placeholder="What is this khata for? (optional)"
        maxLength={160}
        returnKeyType="done"
        onSubmitEditing={save}
        editable={!busy}
      />

      <ErrorBanner message={error} />

      <Button
        label={editing ? "Save changes" : "Create khata"}
        busyLabel={picked ? "Uploading…" : editing ? "Saving…" : "Creating…"}
        icon={editing ? "check" : "plus"}
        busy={busy}
        disabled={!name.trim()}
        onPress={save}
      />
    </>
  );
}
