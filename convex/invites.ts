import { ConvexError, v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type QueryCtx } from "./_generated/server";
import {
  getMembership,
  requireKhata,
  requireMember,
  requireUserId,
} from "./lib/auth";
import { MAX_MEMBERS } from "./lib/limits";
import { khataMembers } from "./lib/members";
import { notifyUsers } from "./lib/notify";
import { displayName, UserSummaries } from "./lib/users";
import { vUserSummary } from "./lib/validators";
import { vInviteStatus } from "./schema";

async function pendingInvite(
  ctx: QueryCtx,
  khataId: Id<"khatas">,
  invitedUserId: Id<"users">,
): Promise<Doc<"invites"> | null> {
  const invites = await ctx.db
    .query("invites")
    .withIndex("by_khata_and_invitee", (q) =>
      q.eq("khataId", khataId).eq("invitedUserId", invitedUserId),
    )
    .order("desc")
    .take(20);
  return invites.find((i) => i.status === "pending") ?? null;
}

const coverUrl = (ctx: QueryCtx, khata: Doc<"khatas">) =>
  khata.coverImageId ? ctx.storage.getUrl(khata.coverImageId) : null;

export const send = mutation({
  args: { khataId: v.id("khatas"), userId: v.id("users") },
  returns: v.id("invites"),
  handler: async (ctx, { khataId, userId }) => {
    const membership = await requireMember(ctx, khataId);
    const me = membership.userId;
    const khata = await requireKhata(ctx, khataId);
    if (userId === me) throw new ConvexError("You are already a member");
    const invitee = await ctx.db.get("users", userId);
    if (invitee === null) throw new ConvexError("User not found");
    if ((await getMembership(ctx, khataId, userId)) !== null) {
      throw new ConvexError("They are already a member of this khata");
    }
    if ((await pendingInvite(ctx, khataId, userId)) !== null) {
      throw new ConvexError("They already have a pending invite");
    }
    if ((await khataMembers(ctx, khataId)).length >= MAX_MEMBERS) {
      throw new ConvexError("This khata is full");
    }
    const inviteId = await ctx.db.insert("invites", {
      khataId,
      invitedBy: me,
      invitedUserId: userId,
      status: "pending",
    });
    const caller = await ctx.db.get("users", me);
    await notifyUsers(ctx, [userId], {
      type: "invite",
      title: `${displayName(caller)} invited you to ${khata.name}`,
      body: "Tap to view the invite",
      url: `/invite/${inviteId}`,
    });
    return inviteId;
  },
});

export const mine = query({
  args: {},
  returns: v.array(
    v.object({
      _id: v.id("invites"),
      khata: v.object({
        _id: v.id("khatas"),
        name: v.string(),
        coverUrl: v.union(v.string(), v.null()),
      }),
      invitedBy: vUserSummary,
      _creationTime: v.number(),
    }),
  ),
  handler: async (ctx) => {
    const userId = await requireUserId(ctx);
    const invites = await ctx.db
      .query("invites")
      .withIndex("by_invitee_and_status", (q) =>
        q.eq("invitedUserId", userId).eq("status", "pending"),
      )
      .order("desc")
      .take(50);
    const users = new UserSummaries(ctx);
    const items = await Promise.all(
      invites.map(async (invite) => {
        const khata = await ctx.db.get("khatas", invite.khataId);
        if (khata === null) return null;
        return {
          _id: invite._id,
          khata: {
            _id: khata._id,
            name: khata.name,
            coverUrl: await coverUrl(ctx, khata),
          },
          invitedBy: await users.get(invite.invitedBy),
          _creationTime: invite._creationTime,
        };
      }),
    );
    return items.filter((i) => i !== null);
  },
});

/** An invite, visible to its invitee and to the khata's members. */
export const get = query({
  args: { inviteId: v.id("invites") },
  returns: v.union(
    v.object({
      _id: v.id("invites"),
      status: vInviteStatus,
      khata: v.object({
        _id: v.id("khatas"),
        name: v.string(),
        description: v.union(v.string(), v.null()),
        coverUrl: v.union(v.string(), v.null()),
        memberCount: v.number(),
      }),
      invitedBy: vUserSummary,
      isForMe: v.boolean(),
    }),
    v.null(),
  ),
  handler: async (ctx, { inviteId }) => {
    const userId = await requireUserId(ctx);
    const invite = await ctx.db.get("invites", inviteId);
    if (invite === null) return null;
    const khata = await ctx.db.get("khatas", invite.khataId);
    if (khata === null) return null;
    const isForMe = invite.invitedUserId === userId;
    if (!isForMe && (await getMembership(ctx, khata._id, userId)) === null) {
      return null;
    }
    const users = new UserSummaries(ctx);
    return {
      _id: invite._id,
      status: invite.status,
      khata: {
        _id: khata._id,
        name: khata.name,
        description: khata.description ?? null,
        coverUrl: await coverUrl(ctx, khata),
        memberCount: (await khataMembers(ctx, khata._id)).length,
      },
      invitedBy: await users.get(invite.invitedBy),
      isForMe,
    };
  },
});

export const respond = mutation({
  args: { inviteId: v.id("invites"), accept: v.boolean() },
  returns: v.null(),
  handler: async (ctx, { inviteId, accept }) => {
    const userId = await requireUserId(ctx);
    const invite = await ctx.db.get("invites", inviteId);
    if (invite === null || invite.invitedUserId !== userId) {
      throw new ConvexError("Invite not found");
    }
    if (invite.status !== "pending") {
      throw new ConvexError("This invite has already been answered");
    }
    const khata = await ctx.db.get("khatas", invite.khataId);
    if (khata === null) throw new ConvexError("This khata no longer exists");

    if (!accept) {
      await ctx.db.patch("invites", inviteId, { status: "declined" });
      return null;
    }
    if ((await getMembership(ctx, khata._id, userId)) === null) {
      if ((await khataMembers(ctx, khata._id)).length >= MAX_MEMBERS) {
        throw new ConvexError("This khata is full");
      }
      await ctx.db.insert("members", {
        khataId: khata._id,
        userId,
        role: "member",
      });
    }
    await ctx.db.patch("invites", inviteId, { status: "accepted" });
    await ctx.db.patch("khatas", khata._id, { updatedAt: Date.now() });
    const me = await ctx.db.get("users", userId);
    await notifyUsers(ctx, [invite.invitedBy], {
      type: "member",
      title: `${displayName(me)} joined ${khata.name}`,
      body: "Your invite was accepted",
      url: `/khata/${khata._id}`,
    });
    return null;
  },
});

export const forKhata = query({
  args: { khataId: v.id("khatas") },
  returns: v.array(
    v.object({
      _id: v.id("invites"),
      user: vUserSummary,
      invitedBy: vUserSummary,
      _creationTime: v.number(),
    }),
  ),
  handler: async (ctx, { khataId }) => {
    await requireMember(ctx, khataId);
    const invites = await ctx.db
      .query("invites")
      .withIndex("by_khata_and_status", (q) =>
        q.eq("khataId", khataId).eq("status", "pending"),
      )
      .order("desc")
      .take(100);
    const users = new UserSummaries(ctx);
    return await Promise.all(
      invites.map(async (i) => ({
        _id: i._id,
        user: await users.get(i.invitedUserId),
        invitedBy: await users.get(i.invitedBy),
        _creationTime: i._creationTime,
      })),
    );
  },
});

export const cancel = mutation({
  args: { inviteId: v.id("invites") },
  returns: v.null(),
  handler: async (ctx, { inviteId }) => {
    const invite = await ctx.db.get("invites", inviteId);
    if (invite === null) throw new ConvexError("Invite not found");
    const membership = await requireMember(ctx, invite.khataId);
    if (
      invite.invitedBy !== membership.userId &&
      membership.role !== "admin"
    ) {
      throw new ConvexError("Only the inviter or a khata admin can cancel this");
    }
    if (invite.status !== "pending") {
      throw new ConvexError("This invite has already been answered");
    }
    await ctx.db.delete("invites", inviteId);
    return null;
  },
});
