import { ConvexError, v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { components } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import {
  internalMutation,
  mutation,
  query,
  type QueryCtx,
} from "./_generated/server";
import { getMembership, requireMember, requireUserId } from "./lib/auth";
import { claimLegacyProfile } from "./lib/legacy";
import { toUserSummary, displayName } from "./lib/users";
import { vUserSummary } from "./lib/validators";

const vMethod = v.object({
  name: v.literal("usernamePassword"),
  profile: v.object({}),
});

/**
 * Convex Auth callback: create the app user on sign-up.
 *
 * The usernamePassword method passes an empty profile and stores the
 * sign-in username (the user's email) only after this runs, so the name and
 * email are filled in right after sign-up: the client calls
 * `users.updateProfile({ name })`, which also copies the sign-in email into
 * the profile (and `onSignIn` / `me` backfill it too).
 */
export const createUser = internalMutation({
  args: { method: vMethod },
  returns: v.id("users"),
  handler: async (ctx) => {
    return await ctx.db.insert("users", {});
  },
});

/** Convex Auth callback, runs on every sign-in: backfill the email copy. */
export const onSignIn = internalMutation({
  args: { method: vMethod, userId: v.id("users") },
  returns: v.null(),
  handler: async (ctx, { userId }) => {
    const user = await ctx.db.get("users", userId);
    if (user !== null && user.email === undefined) {
      const email = await signInEmail(ctx, userId);
      if (email !== null) {
        await ctx.db.patch("users", userId, { email });
        await claimLegacyProfile(ctx, userId, email);
      }
    }
    return null;
  },
});

/** The email the user signs in with (the auth component's username). */
async function signInEmail(
  ctx: QueryCtx,
  userId: Id<"users">,
): Promise<string | null> {
  const username = await ctx.runQuery(
    components.authUsername.public.getUsername,
    { userId },
  );
  return username === null ? null : username.trim().toLowerCase();
}

export const me = query({
  args: {},
  returns: v.union(
    v.object({
      _id: v.id("users"),
      name: v.string(),
      email: v.union(v.string(), v.null()),
      username: v.union(v.string(), v.null()),
      avatarUrl: v.union(v.string(), v.null()),
    }),
    v.null(),
  ),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;
    const user = await ctx.db.get("users", userId);
    if (user === null) return null;
    const email = user.email ?? (await signInEmail(ctx, userId));
    return {
      _id: userId,
      name: displayName({ ...user, email: email ?? undefined }),
      email,
      username: user.username ?? null,
      avatarUrl: user.avatarId ? await ctx.storage.getUrl(user.avatarId) : null,
    };
  },
});

const USERNAME_RE = /^[a-z0-9_.]{3,20}$/;

export const updateProfile = mutation({
  args: { name: v.optional(v.string()), username: v.optional(v.string()) },
  returns: v.null(),
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const user = await ctx.db.get("users", userId);
    if (user === null) throw new ConvexError("User not found");

    const patch: Partial<Doc<"users">> = {};
    if (args.name !== undefined) {
      const name = args.name.trim().replace(/\s+/g, " ");
      if (name.length < 1 || name.length > 60) {
        throw new ConvexError("Name must be 1–60 characters");
      }
      patch.name = name;
    }
    if (args.username !== undefined) {
      const username = args.username.trim().toLowerCase();
      if (!USERNAME_RE.test(username)) {
        throw new ConvexError(
          "Username must be 3–20 characters: letters, numbers, _ or .",
        );
      }
      const taken = await ctx.db
        .query("users")
        .withIndex("by_username", (q) => q.eq("username", username))
        .first();
      if (taken !== null && taken._id !== userId) {
        throw new ConvexError("That username is taken");
      }
      patch.username = username;
    }
    // Copy the sign-in email into the profile (first call after sign-up).
    if (user.email === undefined) {
      const email = await signInEmail(ctx, userId);
      if (email !== null) patch.email = email;
    }
    await ctx.db.patch("users", userId, patch);
    if (patch.email !== undefined) {
      await claimLegacyProfile(ctx, userId, patch.email);
    }
    return null;
  },
});

export const setAvatar = mutation({
  args: { storageId: v.id("_storage") },
  returns: v.null(),
  handler: async (ctx, { storageId }) => {
    const userId = await requireUserId(ctx);
    const user = await ctx.db.get("users", userId);
    if (user === null) throw new ConvexError("User not found");
    if (user.avatarId !== undefined && user.avatarId !== storageId) {
      await ctx.storage.delete(user.avatarId);
    }
    await ctx.db.patch("users", userId, { avatarId: storageId });
    return null;
  },
});

export const search = query({
  args: { term: v.string(), khataId: v.id("khatas") },
  returns: v.array(
    vUserSummary.extend({
      status: v.union(
        v.literal("member"),
        v.literal("invited"),
        v.literal("none"),
      ),
    }),
  ),
  handler: async (ctx, { term, khataId }) => {
    const membership = await requireMember(ctx, khataId);
    const me = membership.userId;
    const text = term.trim();
    if (text.length < 2) return [];

    const found = new Map<Id<"users">, Doc<"users">>();
    const add = (users: Doc<"users">[]) => {
      for (const u of users) if (u._id !== me) found.set(u._id, u);
    };
    if (text.includes("@")) {
      add(
        await ctx.db
          .query("users")
          .withIndex("by_email", (q) => q.eq("email", text.toLowerCase()))
          .take(1),
      );
    }
    const handle = text.toLowerCase().replace(/^@/, "");
    if (handle.length >= 2) {
      add(
        await ctx.db
          .query("users")
          .withIndex("by_username", (q) => q.eq("username", handle))
          .take(1),
      );
      add(
        await ctx.db
          .query("users")
          .withSearchIndex("search_username", (q) =>
            q.search("username", handle),
          )
          .take(20),
      );
    }
    add(
      await ctx.db
        .query("users")
        .withSearchIndex("search_name", (q) => q.search("name", text))
        .take(20),
    );

    const results = [];
    for (const user of [...found.values()].slice(0, 20)) {
      let status: "member" | "invited" | "none" = "none";
      if ((await getMembership(ctx, khataId, user._id)) !== null) {
        status = "member";
      } else {
        const invites = await ctx.db
          .query("invites")
          .withIndex("by_khata_and_invitee", (q) =>
            q.eq("khataId", khataId).eq("invitedUserId", user._id),
          )
          .order("desc")
          .take(20);
        if (invites.some((i) => i.status === "pending")) status = "invited";
      }
      results.push({ ...(await toUserSummary(ctx, user._id, user)), status });
    }
    return results;
  },
});
