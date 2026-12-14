import { paginationOptsValidator, paginationResultValidator } from "convex/server";
import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import {
  internalMutation,
  mutation,
  query,
  type MutationCtx,
} from "./_generated/server";
import { requireUserId } from "./lib/auth";
import { vNotificationType } from "./schema";

const BATCH = 200;

export const list = query({
  args: { paginationOpts: paginationOptsValidator },
  returns: paginationResultValidator(
    v.object({
      _id: v.id("notifications"),
      title: v.string(),
      body: v.string(),
      type: vNotificationType,
      url: v.union(v.string(), v.null()),
      viewed: v.boolean(),
      _creationTime: v.number(),
    }),
  ),
  handler: async (ctx, { paginationOpts }) => {
    const userId = await requireUserId(ctx);
    const result = await ctx.db
      .query("notifications")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .order("desc")
      .paginate(paginationOpts);
    return {
      ...result,
      page: result.page.map((n) => ({
        _id: n._id,
        title: n.title,
        body: n.body,
        type: n.type,
        url: n.url ?? null,
        viewed: n.viewed,
        _creationTime: n._creationTime,
      })),
    };
  },
});

/** Unread count, capped at 99 (show "99+" when it is 99 or more). */
export const unreadCount = query({
  args: {},
  returns: v.number(),
  handler: async (ctx) => {
    const userId = await requireUserId(ctx);
    const unread = await ctx.db
      .query("notifications")
      .withIndex("by_user_and_viewed", (q) =>
        q.eq("userId", userId).eq("viewed", false),
      )
      .take(100);
    return Math.min(unread.length, 99);
  },
});

export const markRead = mutation({
  args: { notificationId: v.id("notifications") },
  returns: v.null(),
  handler: async (ctx, { notificationId }) => {
    const userId = await requireUserId(ctx);
    const notification = await ctx.db.get("notifications", notificationId);
    if (notification === null || notification.userId !== userId) {
      throw new ConvexError("Notification not found");
    }
    if (!notification.viewed) {
      await ctx.db.patch("notifications", notificationId, { viewed: true });
    }
    return null;
  },
});

async function markReadBatch(ctx: MutationCtx, userId: Id<"users">) {
  const unread = await ctx.db
    .query("notifications")
    .withIndex("by_user_and_viewed", (q) =>
      q.eq("userId", userId).eq("viewed", false),
    )
    .take(BATCH);
  for (const n of unread) {
    await ctx.db.patch("notifications", n._id, { viewed: true });
  }
  if (unread.length === BATCH) {
    await ctx.scheduler.runAfter(0, internal.notifications.markAllReadBatch, {
      userId,
    });
  }
}

async function clearBatch(ctx: MutationCtx, userId: Id<"users">) {
  const docs = await ctx.db
    .query("notifications")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .take(BATCH);
  for (const n of docs) await ctx.db.delete("notifications", n._id);
  if (docs.length === BATCH) {
    await ctx.scheduler.runAfter(0, internal.notifications.clearAllBatch, {
      userId,
    });
  }
}

export const markAllRead = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    await markReadBatch(ctx, await requireUserId(ctx));
    return null;
  },
});

export const clearAll = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    await clearBatch(ctx, await requireUserId(ctx));
    return null;
  },
});

export const markAllReadBatch = internalMutation({
  args: { userId: v.id("users") },
  returns: v.null(),
  handler: async (ctx, { userId }) => {
    await markReadBatch(ctx, userId);
    return null;
  },
});

export const clearAllBatch = internalMutation({
  args: { userId: v.id("users") },
  returns: v.null(),
  handler: async (ctx, { userId }) => {
    await clearBatch(ctx, userId);
    return null;
  },
});
