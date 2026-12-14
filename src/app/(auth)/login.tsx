import { useRef, useState } from "react";
import type { TextInputInstance } from "react-native";
import { useSignInWithUsernamePassword } from "@convex-dev/auth/methods/username-password/react";
import { useRouter } from "expo-router";

import { Button, ErrorBanner, Field } from "@/components/form";
import { AuthShell } from "@/components/profile/auth-shell";
import { isEmail, normaliseEmail, signInMessage } from "@/components/profile/auth-errors";
import { PasswordField, focusField } from "@/components/profile/password-field";
import { api } from "@convex/_generated/api";

/**
 * Email + password sign-in. The email is the account's username.
 *
 * Nothing navigates on success: the root layout's guard swaps to the tabs as
 * soon as the session lands.
 */
export default function LoginScreen() {
  const router = useRouter();
  const { signIn, pending } = useSignInWithUsernamePassword(api.auth);
  const passwordRef = useRef<TextInputInstance>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  const ready = email.trim().length > 0 && password.length > 0;

  const submit = async () => {
    if (!ready || pending) return;
    if (!isEmail(email)) {
      setError("Enter a valid email");
      return;
    }
    setError(null);
    const result = await signIn({ username: normaliseEmail(email), password });
    if (result.status === "error") setError(signInMessage(result.userError));
  };

  return (
    <AuthShell
      image={require("@/assets/images/onboarding-settle.webp")}
      title="Welcome back"
      subtitle="Sign in to pick up where you left off."
      footer={{ prompt: "Don't have an account?", action: "Sign up", onPress: () => router.replace("/signup") }}
    >
      <ErrorBanner message={error} />

      <Field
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
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={() => void submit()}
        editable={!pending}
      />

      <Button
        label="Sign in"
        tone="contrast"
        raised
        busyLabel="Signing in…"
        busy={pending}
        disabled={!ready}
        onPress={() => void submit()}
        className="mt-1"
      />
    </AuthShell>
  );
}
