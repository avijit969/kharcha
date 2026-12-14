import { v } from "convex/values";
import { DEFAULT_MIN_PASSWORD_LENGTH } from "@convex-dev/auth/methods/username-password";
import { components } from "./_generated/api";
import { internalMutation } from "./_generated/server";

// Operator tools, run from the CLI or the dashboard only (internal).

/**
 * Sets a new password for the account signed in with `email`.
 *
 *   npx convex run admin:setPassword '{"email":"someone@example.com","password":"…"}'
 *
 * Kharcha has no email provider, so there is no self-serve reset; this is it.
 * An email with no account (e.g. a profile migrated from Supabase that hasn't
 * signed up yet) reports `no_account`: that person should sign up instead,
 * which also brings back their old data.
 */
export const setPassword = internalMutation({
  args: { email: v.string(), password: v.string() },
  returns: v.union(
    v.object({ status: v.literal("updated") }),
    v.object({ status: v.literal("no_account") }),
    v.object({ status: v.literal("rejected"), reason: v.string() }),
  ),
  handler: async (ctx, { email, password }) => {
    const userId = await ctx.runQuery(
      components.authUsername.public.getUserIdByUsername,
      { username: email.trim().toLowerCase() },
    );
    if (userId === null) return { status: "no_account" as const };

    const result = await ctx.runMutation(
      components.authPassword.public._internal_dangerous_setPassword,
      { userId, password, minimumLength: DEFAULT_MIN_PASSWORD_LENGTH },
    );
    if (result.success) return { status: "updated" as const };
    return { status: "rejected" as const, reason: result.userError.error };
  },
});
