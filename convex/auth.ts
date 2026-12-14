import { components, internal } from "./_generated/api";
import { setupConvexAuth } from "@convex-dev/auth/server";
import { setupUsernamePassword } from "@convex-dev/auth/methods/username-password/server";

// Email + password sign-in.
//
// Convex Auth 2.x's `emailPassword` method requires a validated email (it sends
// a challenge link through the Resend component) before the first sign-in, and
// cannot skip verification. Kharcha has no email provider, so it uses the
// `usernamePassword` method with the user's email address as the username.
// The client trims + lowercases the email and passes it as `username`.
const auth = setupConvexAuth({ component: components.auth });
export const { signOut, refreshSession, isAuthenticated } = auth;

export const {
  signUpWithUsernamePassword,
  signInWithUsernamePassword,
  changePassword,
} = setupUsernamePassword(auth, {
  component: components.authPassword,
  usernameComponent: components.authUsername,
}).attachUserCallbacks({
  createUser: internal.users.createUser,
  onSignIn: internal.users.onSignIn,
});
