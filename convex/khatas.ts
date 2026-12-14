import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import {
  internalMutation,
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server";
import {
  getMembership,
  requireAdmin,
  requireMember,
  requireUserId,
} from "./lib/auth";
import { DELETE_BATCH, MAX_KHATAS, MAX_MEMBERS } from "./lib/limits";
import { khataMembers } from "./lib/members";
import { UserSummaries } from "./lib/users";
import { vUserSummary } from "./lib/validators";
import { vRole } from "./schema";

function cleanName(name: string): string {
  const trimmed = name.trim().replace(/\s+/g, " ");
  if (trimmed.length < 1 || trimmed.length > 80) {
    throw new ConvexError("Name must be 1–80 characters");
  }
  return trimmed;
}

function cleanDescription(description: string): string | undefined {
  const trimmed = description.trim();
  if (trimmed.length > 500) {
    throw new ConvexError("Description must be at most 500 characters");
  }
  return trimmed === "" ? undefined : trimmed;
}

const coverUrl = (ctx: QueryCtx, khata: Doc<"khatas">) =>
  khata.coverImageId ? ctx.storage.getUrl(khata.coverImageId) : null;

export const list = query({
  args: {},
  returns: v.array(
    v.object({
      _id: v.id("khatas"),
      name: v.string(),
      description: v.union(v.string(), v.null()),
      coverUrl: v.union(v.string(), v.null()),
      role: vRole,
      memberCount: v.number(),
      totalSpent: v.number(),
      kharchaCount: v.number(),
      updatedAt: v.number(),
      members: v.array(vUserSummary),
    }),
  ),
  handler: async (ctx) => {
    const userId = await requireUserId(ctx);
    const memberships = await ctx.db
      .query("members")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .take(MAX_KHATAS);
    const users = new UserSummaries(ctx);
    const items = await Promise.all(
      memberships.map(async (membership) => {
        const khata = await ctx.db.get("khatas", membership.khataId);
        if (khata === null) return null;
        const members = await khataMembers(ctx, khata._id);
        return {
          _id: khata._id,
          name: khata.name,
          description: khata.description ?? null,
          coverUrl: await coverUrl(ctx, khata),
          role: membership.role,
          memberCount: members.length,
          totalSpent: khata.totalSpent,
          kharchaCount: khata.kharchaCount,
          updatedAt: khata.updatedAt,
          members: await Promise.all(
            members.slice(0, 4).map((m) => users.get(m.userId)),
          ),
        };
      }),
    );
    return items
      .filter((item) => item !== null)
      .sort((a, b) => b.updatedAt - a.updatedAt);
  },
});

export const get = query({
  args: { khataId: v.id("khatas") },
  returns: v.union(
    v.object({
      _id: v.id("khatas"),
      name: v.string(),
      description: v.union(v.string(), v.null()),
      coverUrl: v.union(v.string(), v.null()),
      createdBy: vUserSummary,
      myRole: vRole,
      totalSpent: v.number(),
      kharchaCount: v.number(),
      members: v.array(vUserSummary.extend({ role: vRole })),
      _creationTime: v.number(),
    }),
    v.null(),
  ),
  handler: async (ctx, { khataId }) => {
    const userId = await requireUserId(ctx);
    const khata = await ctx.db.get("khatas", khataId);
    if (khata === null) return null;
    const membership = await getMembership(ctx, khataId, userId);
    if (membership === null) {
      throw new ConvexError("You are not a member of this khata");
    }
    const users = new UserSummaries(ctx);
    const members = await khataMembers(ctx, khataId);
    return {
      _id: khata._id,
      name: khata.name,
      description: khata.description ?? null,
      coverUrl: await coverUrl(ctx, khata),
      createdBy: await users.get(khata.createdBy),
      myRole: membership.role,
      totalSpent: khata.totalSpent,
      kharchaCount: khata.kharchaCount,
      members: await Promise.all(
        members.map(async (m) => ({
          ...(await users.get(m.userId)),
          role: m.role,
        })),
      ),
      _creationTime: khata._creationTime,
    };
  },
});

export const create = mutation({
  args: {
    name: v.string(),
    description: v.optional(v.string()),
    coverImageId: v.optional(v.id("_storage")),
  },
  returns: v.id("khatas"),
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const khataId = await ctx.db.insert("khatas", {
      name: cleanName(args.name),
      description:
        args.description === undefined
          ? undefined
          : cleanDescription(args.description),
      coverImageId: args.coverImageId,
      createdBy: userId,
      totalSpent: 0,
      kharchaCount: 0,
      updatedAt: Date.now(),
    });
    await ctx.db.insert("members", { khataId, userId, role: "admin" });
    return khataId;
  },
});

/**
 * Edit a khata (admins only). `description` and `coverImageId` are left
 * unchanged when omitted; pass `description: ""` to clear the description.
 */
export const update = mutation({
  args: {
    khataId: v.id("khatas"),
    name: v.string(),
    description: v.optional(v.string()),
    coverImageId: v.optional(v.id("_storage")),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireAdmin(ctx, args.khataId);
    const khata = await ctx.db.get("khatas", args.khataId);
    if (khata === null) throw new ConvexError("Khata not found");
    const patch: Partial<Doc<"khatas">> = {
      name: cleanName(args.name),
      updatedAt: Date.now(),
    };
    if (args.description !== undefined) {
      patch.description = cleanDescription(args.description);
    }
    if (
      args.coverImageId !== undefined &&
      args.coverImageId !== khata.coverImageId
    ) {
      if (khata.coverImageId !== undefined) {
        await ctx.storage.delete(khata.coverImageId);
      }
      patch.coverImageId = args.coverImageId;
    }
    await ctx.db.patch("khatas", args.khataId, patch);
    return null;
  },
});

/**
 * Delete the khata row, its members and cover now (so it vanishes from every
 * list immediately), and purge the rest of its data in background batches.
 */
async function deleteKhata(ctx: MutationCtx, khata: Doc<"khatas">) {
  const members = await ctx.db
    .query("members")
    .withIndex("by_khata_and_user", (q) => q.eq("khataId", khata._id))
    .take(MAX_MEMBERS);
  for (const m of members) await ctx.db.delete("members", m._id);
  if (khata.coverImageId !== undefined) {
    await ctx.storage.delete(khata.coverImageId);
  }
  await ctx.db.delete("khatas", khata._id);
  await ctx.scheduler.runAfter(0, internal.khatas.purge, {
    khataId: khata._id,
  });
}

/** Background deletion of a deleted khata's data, in batches. */
export const purge = internalMutation({
  args: { khataId: v.id("khatas") },
  returns: v.null(),
  handler: async (ctx, { khataId }) => {
    let more = false;
    const track = (n: number) => {
      if (n === DELETE_BATCH) more = true;
    };

    const members = await ctx.db
      .query("members")
      .withIndex("by_khata_and_user", (q) => q.eq("khataId", khataId))
      .take(DELETE_BATCH);
    for (const d of members) await ctx.db.delete("members", d._id);
    track(members.length);

    const invites = await ctx.db
      .query("invites")
      .withIndex("by_khata_and_status", (q) => q.eq("khataId", khataId))
      .take(DELETE_BATCH);
    for (const d of invites) await ctx.db.delete("invites", d._id);
    track(invites.length);

    const splits = await ctx.db
      .query("splits")
      .withIndex("by_khata", (q) => q.eq("khataId", khataId))
      .take(DELETE_BATCH);
    for (const d of splits) await ctx.db.delete("splits", d._id);
    track(splits.length);

    const kharchas = await ctx.db
      .query("kharchas")
      .withIndex("by_khata_and_spentAt", (q) => q.eq("khataId", khataId))
      .take(DELETE_BATCH);
    for (const d of kharchas) await ctx.db.delete("kharchas", d._id);
    track(kharchas.length);

    const settlements = await ctx.db
      .query("settlements")
      .withIndex("by_khata_and_settledAt", (q) => q.eq("khataId", khataId))
      .take(DELETE_BATCH);
    for (const d of settlements) await ctx.db.delete("settlements", d._id);
    track(settlements.length);

    if (more) {
      await ctx.scheduler.runAfter(0, internal.khatas.purge, { khataId });
    }
    return null;
  },
});

export const remove = mutation({
  args: { khataId: v.id("khatas") },
  returns: v.null(),
  handler: async (ctx, { khataId }) => {
    await requireAdmin(ctx, khataId);
    const khata = await ctx.db.get("khatas", khataId);
    if (khata === null) throw new ConvexError("Khata not found");
    await deleteKhata(ctx, khata);
    return null;
  },
});

export const removeMember = mutation({
  args: { khataId: v.id("khatas"), userId: v.id("users") },
  returns: v.null(),
  handler: async (ctx, { khataId, userId }) => {
    const me = await requireAdmin(ctx, khataId);
    const target = await getMembership(ctx, khataId, userId);
    if (target === null) {
      throw new ConvexError("That person is not a member of this khata");
    }
    if (target.userId === me.userId) {
      const members = await khataMembers(ctx, khataId);
      const otherAdmins = members.filter(
        (m) => m.role === "admin" && m.userId !== me.userId,
      );
      if (otherAdmins.length === 0) {
        throw new ConvexError(
          "You are the only admin, so you can't remove yourself",
        );
      }
    }
    await ctx.db.delete("members", target._id);
    await ctx.db.patch("khatas", khataId, { updatedAt: Date.now() });
    return null;
  },
});

export const leave = mutation({
  args: { khataId: v.id("khatas") },
  returns: v.null(),
  handler: async (ctx, { khataId }) => {
    const me = await requireMember(ctx, khataId);
    const khata = await ctx.db.get("khatas", khataId);
    if (khata === null) throw new ConvexError("Khata not found");
    const others = (await khataMembers(ctx, khataId)).filter(
      (m) => m.userId !== me.userId,
    );
    if (others.length === 0) {
      await deleteKhata(ctx, khata);
      return null;
    }
    if (me.role === "admin" && !others.some((m) => m.role === "admin")) {
      // `others` is oldest membership first.
      await ctx.db.patch("members", others[0]._id, { role: "admin" });
    }
    await ctx.db.delete("members", me._id);
    await ctx.db.patch("khatas", khataId, { updatedAt: Date.now() });
    return null;
  },
});
