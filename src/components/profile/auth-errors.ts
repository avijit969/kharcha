import { DEFAULT_MIN_PASSWORD_LENGTH } from "@convex-dev/auth/methods/username-password";
import type {
  SignInWithUsernamePasswordResult,
  SignUpWithUsernamePasswordResult,
} from "@convex-dev/auth/methods/username-password/react";
import type { FunctionReturnType } from "convex/server";

import { api } from "@convex/_generated/api";

/**
 * Client-side checks and the sentence for every auth failure code.
 *
 * Each switch is exhaustive and ends in `satisfies never`, so a code the auth
 * package adds later breaks the build here instead of showing "undefined".
 */

/** The backend's own minimum, so the hint and the check cannot drift from it. */
export const MIN_PASSWORD = DEFAULT_MIN_PASSWORD_LENGTH;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** The email as it is stored as the sign-in username. */
export const normaliseEmail = (email: string) => email.trim().toLowerCase();

export const isEmail = (email: string) => EMAIL_RE.test(normaliseEmail(email));

/** A reason the password cannot be used, or null when it can. */
export function passwordProblem(password: string): string | null {
  if (password.length === 0) return "Enter a password";
  if (password !== password.trim()) return "Remove the spaces at the start or end";
  if (password.length < MIN_PASSWORD) return `Use at least ${MIN_PASSWORD} characters`;
  return null;
}

const seconds = (ms: number) => Math.max(1, Math.ceil(ms / 1000));

type SignUpError = Extract<SignUpWithUsernamePasswordResult, { status: "error" }>["userError"];
type SignInError = Extract<SignInWithUsernamePasswordResult, { status: "error" }>["userError"];
type ChangePasswordError = Extract<
  FunctionReturnType<typeof api.auth.changePassword>,
  { success: false }
>["userError"];

export function signUpMessage(userError: SignUpError): string {
  switch (userError.error) {
    case "USERNAME_TAKEN":
      return "An account with this email already exists";
    case "USERNAME_TOO_SHORT":
    case "USERNAME_TOO_LONG":
    case "USERNAME_HAS_SURROUNDING_WHITESPACE":
    case "USERNAME_HAS_INVALID_CHARACTERS":
      return "Enter a valid email";
    case "PASSWORD_TOO_SHORT":
      return `Use at least ${userError.minimumLength} characters`;
    case "PASSWORD_TOO_LONG":
      return "That password is too long";
    case "PASSWORD_HAS_SURROUNDING_WHITESPACE":
      return "Remove the spaces at the start or end of the password";
    case "PASSWORD_TOO_COMMON":
      return "That password is too common";
    case "OTHER_ERROR":
      return "Couldn't create your account. Check your connection and try again.";
    default:
      return userError satisfies never;
  }
}

export function signInMessage(userError: SignInError): string {
  switch (userError.error) {
    case "USER_NOT_FOUND":
    case "INVALID_CREDENTIALS":
      return "Email or password is incorrect";
    case "RATE_LIMITED":
      return `Too many attempts. Try again in ${seconds(userError.retryAfterMs)} seconds`;
    case "PASSWORD_TOO_SHORT":
    case "PASSWORD_TOO_LONG":
    case "PASSWORD_HAS_SURROUNDING_WHITESPACE":
      // A password that could never have been set cannot be the right one.
      return "Email or password is incorrect";
    case "OTHER_ERROR":
      return "Couldn't sign in. Check your connection and try again.";
    default:
      return userError satisfies never;
  }
}

export function changePasswordMessage(userError: ChangePasswordError): string {
  switch (userError.error) {
    case "NOT_LOGGED_IN":
      return "Your session has ended. Sign in again to change your password.";
    case "INVALID_CREDENTIALS":
      return "Your current password is incorrect";
    case "RATE_LIMITED":
      return `Too many attempts. Try again in ${seconds(userError.retryAfterMs)} seconds`;
    case "PASSWORD_TOO_SHORT":
      return `Use at least ${userError.minimumLength} characters`;
    case "PASSWORD_TOO_LONG":
      return "That password is too long";
    case "PASSWORD_HAS_SURROUNDING_WHITESPACE":
      return "Remove the spaces at the start or end of the new password";
    case "PASSWORD_TOO_COMMON":
      return "That password is too common";
    default:
      return userError satisfies never;
  }
}
