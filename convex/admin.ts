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
 * (In Windows PowerShell: "{email:'someone@example.com',password:'…'}".)
 *
 * Kharcha has no email provider, so there is no self-serve reset; this is it.
 * If the email has no login yet but a profile carries it (one migrated from
 * Supabase, whose password couldn't come over), the login is created on that
 * profile, so its khatas and expenses are there at the first sign-in.
 */
export const setPassword = internalMutation({
  args: { email: v.string(), password: v.string() },
  returns: v.union(
    v.object({ status: v.literal("updated") }),
    v.object({ status: v.literal("created") }),
    v.object({ status: v.literal("no_account") }),
    v.object({ status: v.literal("rejected"), reason: v.string() }),
  ),
  handler: async (ctx, { email, password }) => {
    const username = email.trim().toLowerCase();
    const existing = await ctx.runQuery(
      components.authUsername.public.getUserIdByUsername,
      { username },
    );

    let userId = existing;
    if (userId === null) {
      const profile = await ctx.db
        .query("users")
        .withIndex("by_email", (q) => q.eq("email", username))
        .first();
      if (profile === null) return { status: "no_account" as const };
      const login = await ctx.runQuery(
        components.authUsername.public.getUsername,
        { userId: profile._id },
      );
      if (login !== null) return { status: "no_account" as const };
      userId = profile._id;
    }

    // Password first: it validates without writing anything else.
    const result = await ctx.runMutation(
      components.authPassword.public._internal_dangerous_setPassword,
      { userId, password, minimumLength: DEFAULT_MIN_PASSWORD_LENGTH },
    );
    if (!result.success) {
      return { status: "rejected" as const, reason: result.userError.error };
    }
    if (existing !== null) return { status: "updated" as const };

    const named = await ctx.runMutation(
      components.authUsername.public.setUsername,
      { userId, username },
    );
    if (!named.success) {
      // Throw so the password written above rolls back with it.
      throw new Error(`Could not set the sign-in email: ${named.userError.error}`);
    }
    return { status: "created" as const };
  },
});
