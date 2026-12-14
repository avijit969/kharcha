import { useRef, useState } from "react";
import type { TextInputInstance } from "react-native";
import { useSignUpWithUsernamePassword } from "@convex-dev/auth/methods/username-password/react";
import { useMutation } from "convex/react";
import { useRouter } from "expo-router";

import { Button, ErrorBanner, Field } from "@/components/form";
import { AuthShell } from "@/components/profile/auth-shell";
import {
  MIN_PASSWORD,
  isEmail,
  normaliseEmail,
  passwordProblem,
  signUpMessage,
} from "@/components/profile/auth-errors";
import { PasswordField, focusField } from "@/components/profile/password-field";
import { api } from "@convex/_generated/api";

/**
 * Account creation: name, email (the sign-in username) and password.
 *
 * The auth method stores no profile, so the name is saved straight after the
 * account exists. Nothing navigates afterwards: the root guard swaps to the
 * tabs once the session lands, possibly unmounting this screen mid-handler.
 */
export default function SignupScreen() {
  const router = useRouter();
  const { signUp, pending } = useSignUpWithUsernamePassword(api.auth);
  const updateProfile = useMutation(api.users.updateProfile);
  const emailRef = useRef<TextInputInstance>(null);
  const passwordRef = useRef<TextInputInstance>(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [tried, setTried] = useState(false);

  const ready = name.trim().length > 0 && email.trim().length > 0 && password.length > 0;
  const problem = passwordProblem(password);

  const submit = async () => {
    if (!ready || pending) return;
    setTried(true);
    if (!isEmail(email)) {
      setError("Enter a valid email");
      return;
    }
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    const fullName = name.trim();
    const result = await signUp({ username: normaliseEmail(email), password });
    if (result.status === "error") {
      setError(signUpMessage(result.userError));
      return;
    }
    // First thing after the session exists. The mutation runs on the shared
    // client, so it completes even if the guard has already swapped screens.
    try {
      await updateProfile({ name: fullName });
    } catch {
      // Not fatal: the name can be set from the profile tab.
    }
  };

  return (
    <AuthShell
      image={require("@/assets/images/onboarding-split.webp")}
      title="Create your account"
      subtitle="Join Kharcha and keep the hisab with friends."
      footer={{ prompt: "Already have an account?", action: "Sign in", onPress: () => router.replace("/login") }}
    >
      <ErrorBanner message={error} />

      <Field
        label="Full name"
        icon="profile"
        value={name}
        onChangeText={setName}
        placeholder="Your name"
        autoCapitalize="words"
        autoComplete="name"
        textContentType="name"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => focusField(emailRef)}
        maxLength={60}
        editable={!pending}
      />

      <Field
        ref={emailRef}
        label="Email"
        icon="mail"
        value={email}
        onChangeText={setEmail}
        placeholder="you@example.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="username"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => focusField(passwordRef)}
        editable={!pending}
      />

      <PasswordField
        ref={passwordRef}
        label="Password"
        value={password}
        onChangeText={setPassword}
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="go"
        onSubmitEditing={() => void submit()}
        editable={!pending}
        hint={tried && problem ? problem : `At least ${MIN_PASSWORD} characters`}
        hintTone={tried && problem ? "error" : "muted"}
      />

      <Button
        label="Create account"
        tone="contrast"
        raised
        busyLabel="Creating account…"
        busy={pending}
        disabled={!ready}
        onPress={() => void submit()}
        className="mt-1"
      />
    </AuthShell>
  );
}
