import { forwardRef, useState } from "react";
import * as Haptics from "expo-haptics";
import { useMutation } from "convex/react";

import { Button, ErrorBanner, Field } from "@/components/form";
import { Sheet, SheetTitle, type SheetRef } from "@/components/sheet";
import { friendlyError } from "@/lib/errors";
import { api } from "@convex/_generated/api";

const USERNAME_RE = /^[a-z0-9_.]{3,20}$/;

const cleanUsername = (value: string) => value.trim().toLowerCase().replace(/^@/, "");

type Me = { name: string; username: string | null };

/** Name and username, in a sheet. Its form mounts fresh on every present. */
export const EditProfileSheet = forwardRef<SheetRef, { me: Me | null | undefined }>(
  function EditProfileSheet({ me }, ref) {
    const close = () => {
      if (ref && typeof ref !== "function") ref.current?.dismiss();
    };
    return <Sheet ref={ref}>{me ? <EditProfileForm me={me} onDone={close} /> : null}</Sheet>;
  }
);

function EditProfileForm({ me, onDone }: { me: Me; onDone: () => void }) {
  const updateProfile = useMutation(api.users.updateProfile);
  const [name, setName] = useState(me.name);
  const [username, setUsername] = useState(me.username ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    const nextName = name.trim().replace(/\s+/g, " ");
    const nextUsername = cleanUsername(username);
    if (!nextName) {
      setError("Enter your name");
      return;
    }
    if (nextUsername && !USERNAME_RE.test(nextUsername)) {
      setError("Username must be 3–20 characters: letters, numbers, _ or .");
      return;
    }
    if (!nextUsername && me.username) {
      setError("A username can be changed but not removed");
      return;
    }

    const patch: { name?: string; username?: string } = {};
    if (nextName !== me.name) patch.name = nextName;
    if (nextUsername && nextUsername !== me.username) patch.username = nextUsername;
    if (!patch.name && !patch.username) {
      onDone();
      return;
    }

    setBusy(true);
    setError(null);
    try {
      await updateProfile(patch);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onDone();
    } catch (caught) {
      setError(friendlyError(caught, "Couldn't save your profile. Please try again."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <SheetTitle subtitle="How friends see you in every khata">Edit profile</SheetTitle>
      <ErrorBanner message={error} />
      <Field
        inSheet
        label="Name"
        icon="profile"
        value={name}
        onChangeText={setName}
        placeholder="Your name"
        autoCapitalize="words"
        autoComplete="name"
        textContentType="name"
        maxLength={60}
        returnKeyType="next"
      />
      <Field
        inSheet
        label="Username"
        icon="at"
        value={username}
        onChangeText={(value) => setUsername(value.replace(/^@/, "").toLowerCase())}
        placeholder="your.handle"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="username-new"
        maxLength={21}
        returnKeyType="done"
        onSubmitEditing={() => void save()}
      />
      <Button label="Save" busyLabel="Saving…" busy={busy} onPress={() => void save()} />
    </>
  );
}
