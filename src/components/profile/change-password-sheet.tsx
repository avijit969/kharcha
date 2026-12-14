import { forwardRef, useRef, useState } from "react";
import type { TextInputInstance } from "react-native";
import * as Haptics from "expo-haptics";
import { useMutation } from "convex/react";

import { Button, ErrorBanner } from "@/components/form";
import { changePasswordMessage, MIN_PASSWORD, passwordProblem } from "@/components/profile/auth-errors";
import { PasswordField, focusField } from "@/components/profile/password-field";
import { Sheet, SheetTitle, type SheetRef } from "@/components/sheet";
import { friendlyError } from "@/lib/errors";
import { api } from "@convex/_generated/api";

/** Current and new password, in a sheet. Its form mounts fresh on every present. */
export const ChangePasswordSheet = forwardRef<SheetRef>(function ChangePasswordSheet(_props, ref) {
  const close = () => {
    if (ref && typeof ref !== "function") ref.current?.dismiss();
  };
  return (
    <Sheet ref={ref}>
      <ChangePasswordForm onDone={close} />
    </Sheet>
  );
});

function ChangePasswordForm({ onDone }: { onDone: () => void }) {
  const changePassword = useMutation(api.auth.changePassword);
  const nextRef = useRef<TextInputInstance>(null);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const problem = passwordProblem(next);
  const ready = current.length > 0 && next.length > 0;

  const save = async () => {
    if (!ready || busy) return;
    setTried(true);
    if (problem) {
      setError(problem);
      return;
    }
    if (next === current) {
      setError("Choose a password different from the current one");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await changePassword({
        currentPassword: current,
        newPassword: next,
        signOutOtherSessions: true,
      });
      if (result.success) {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        onDone();
      } else {
        setError(changePasswordMessage(result.userError));
      }
    } catch (caught) {
      setError(friendlyError(caught, "Couldn't change your password. Please try again."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <SheetTitle subtitle="Your other devices will be signed out">Change password</SheetTitle>
      <ErrorBanner message={error} />
      <PasswordField
        inSheet
        label="Current password"
        value={current}
        onChangeText={setCurrent}
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => focusField(nextRef)}
      />
      <PasswordField
        ref={nextRef}
        inSheet
        label="New password"
        value={next}
        onChangeText={setNext}
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="done"
        onSubmitEditing={() => void save()}
        hint={tried && problem ? problem : `At least ${MIN_PASSWORD} characters`}
        hintTone={tried && problem ? "error" : "muted"}
      />
      <Button
        label="Change password"
        busyLabel="Changing…"
        busy={busy}
        disabled={!ready}
        onPress={() => void save()}
      />
    </>
  );
}
