import { paginationOptsValidator, paginationResultValidator } from "convex/server";
import { ConvexError, v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type MutationCtx } from "./_generated/server";
import { getMembership, requireKhata, requireMember } from "./lib/auth";
import { MAX_MEMBERS } from "./lib/limits";
import { khataMembers } from "./lib/members";
import { cleanAmount, equalShares, formatRupees, round2 } from "./lib/money";
import { notifyUsers } from "./lib/notify";
import { displayName, UserSummaries } from "./lib/users";
import {
  vCategory,
  vKharchaPaymentMode,
  vUserSummary,
} from "./lib/validators";

const MAX_SPLITS_PER_KHARCHA = 1000;

function cleanName(name: string): string {
  const trimmed = name.trim().replace(/\s+/g, " ");
  if (trimmed.length < 1 || trimmed.length > 80) {
    throw new ConvexError("Name must be 1–80 characters");
  }
  return trimmed;
}

/** Dedupe `splitWith` and check every user is a member of the khata. */
async function cleanSplitWith(
  ctx: MutationCtx,
  khataId: Id<"khatas">,
  splitWith: Id<"users">[],
): Promise<Id<"users">[]> {
  const ids = [...new Set(splitWith)];
  if (ids.length === 0) {
    throw new ConvexError("Pick at least one person to split with");
  }
  if (ids.length > MAX_MEMBERS) {
    throw new ConvexError("Too many people in the split");
  }
  for (const userId of ids) {
    if ((await getMembership(ctx, khataId, userId)) === null) {
      throw new ConvexError("Everyone in the split must be a khata member");
    }
  }
  return ids;
}

async function splitsOf(ctx: MutationCtx, kharchaId: Id<"kharchas">) {
  return await ctx.db
    .query("splits")
    .withIndex("by_kharcha", (q) => q.eq("kharchaId", kharchaId))
    .take(MAX_SPLITS_PER_KHARCHA);
}

async function insertSplits(
  ctx: MutationCtx,
  kharcha: { _id: Id<"kharchas">; khataId: Id<"khatas">; amount: number },
  userIds: Id<"users">[],
) {
  const shares = equalShares(kharcha.amount, userIds.length);
  for (let i = 0; i < userIds.length; i++) {
    await ctx.db.insert("splits", {
      kharchaId: kharcha._id,
      khataId: kharcha.khataId,
      userId: userIds[i],
      amount: shares[i],
    });
  }
}

/** Load a kharcha and check the caller is its payer or a khata admin. */
async function requireKharchaEditor(
  ctx: MutationCtx,
  kharchaId: Id<"kharchas">,
): Promise<{ kharcha: Doc<"kharchas">; khata: Doc<"khatas"> }> {
  const kharcha = await ctx.db.get("kharchas", kharchaId);
  if (kharcha === null) throw new ConvexError("Kharcha not found");
  const membership = await requireMember(ctx, kharcha.khataId);
  if (kharcha.paidBy !== membership.userId && membership.role !== "admin") {
    throw new ConvexError("Only the payer or a khata admin can change this");
  }
  const khata = await requireKhata(ctx, kharcha.khataId);
  return { kharcha, khata };
}

export const list = query({
  args: { khataId: v.id("khatas"), paginationOpts: paginationOptsValidator },
  returns: paginationResultValidator(
    v.object({
      _id: v.id("kharchas"),
      name: v.string(),
      amount: v.number(),
      category: v.string(),
      paymentMode: v.string(),
      spentAt: v.number(),
      updatedAt: v.union(v.number(), v.null()),
      paidBy: vUserSummary,
      splitWith: v.array(v.id("users")),
    }),
  ),
  handler: async (ctx, { khataId, paginationOpts }) => {
    await requireMember(ctx, khataId);
    const result = await ctx.db
      .query("kharchas")
      .withIndex("by_khata_and_spentAt", (q) => q.eq("khataId", khataId))
      .order("desc")
      .paginate(paginationOpts);
    const users = new UserSummaries(ctx);
    const page = await Promise.all(
      result.page.map(async (k) => {
        const splits = await ctx.db
          .query("splits")
          .withIndex("by_kharcha", (q) => q.eq("kharchaId", k._id))
          .take(MAX_SPLITS_PER_KHARCHA);
        return {
          _id: k._id,
          name: k.name,
          amount: k.amount,
          category: k.category,
          paymentMode: k.paymentMode,
          spentAt: k.spentAt,
          updatedAt: k.updatedAt ?? null,
          paidBy: await users.get(k.paidBy),
          splitWith: splits.map((s) => s.userId),
        };
      }),
    );
    return { ...result, page };
  },
});

export const create = mutation({
  args: {
    khataId: v.id("khatas"),
    name: v.string(),
    amount: v.number(),
    category: vCategory,
    paymentMode: vKharchaPaymentMode,
    splitWith: v.array(v.id("users")),
    spentAt: v.optional(v.number()),
  },
  returns: v.id("kharchas"),
  handler: async (ctx, args) => {
    const membership = await requireMember(ctx, args.khataId);
    const me = membership.userId;
    const khata = await requireKhata(ctx, args.khataId);
    const name = cleanName(args.name);
    const amount = cleanAmount(args.amount);
    const splitWith = await cleanSplitWith(ctx, args.khataId, args.splitWith);
    const now = Date.now();
    const spentAt = args.spentAt ?? now;
    if (!Number.isFinite(spentAt)) throw new ConvexError("Invalid date");

    const kharchaId = await ctx.db.insert("kharchas", {
      khataId: args.khataId,
      name,
      amount,
      category: args.category,
      paymentMode: args.paymentMode,
      paidBy: me,
      spentAt,
    });
    await insertSplits(
      ctx,
      { _id: kharchaId, khataId: args.khataId, amount },
      splitWith,
    );
    await ctx.db.patch("khatas", args.khataId, {
      totalSpent: round2(khata.totalSpent + amount),
      kharchaCount: khata.kharchaCount + 1,
      updatedAt: now,
    });

    const others = (await khataMembers(ctx, args.khataId))
      .map((m) => m.userId)
      .filter((id) => id !== me);
    const caller = await ctx.db.get("users", me);
    await notifyUsers(ctx, others, {
      type: "kharcha",
      title: `${displayName(caller)} added ₹${formatRupees(amount)}`,
      body: `${name} in ${khata.name}`,
      url: `/khata/${args.khataId}`,
    });
    return kharchaId;
  },
});

export const update = mutation({
  args: {
    kharchaId: v.id("kharchas"),
    name: v.string(),
    amount: v.number(),
    category: vCategory,
    paymentMode: vKharchaPaymentMode,
    splitWith: v.array(v.id("users")),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { kharcha, khata } = await requireKharchaEditor(ctx, args.kharchaId);
    const name = cleanName(args.name);
    const amount = cleanAmount(args.amount);
    const splitWith = await cleanSplitWith(ctx, kharcha.khataId, args.splitWith);
    const now = Date.now();

    for (const s of await splitsOf(ctx, kharcha._id)) {
      await ctx.db.delete("splits", s._id);
    }
    await insertSplits(
      ctx,
      { _id: kharcha._id, khataId: kharcha.khataId, amount },
      splitWith,
    );
    await ctx.db.patch("kharchas", kharcha._id, {
      name,
      amount,
      category: args.category,
      paymentMode: args.paymentMode,
      updatedAt: now,
    });
    await ctx.db.patch("khatas", khata._id, {
      totalSpent: round2(khata.totalSpent - kharcha.amount + amount),
      updatedAt: now,
    });
    return null;
  },
});

export const remove = mutation({
  args: { kharchaId: v.id("kharchas") },
  returns: v.null(),
  handler: async (ctx, { kharchaId }) => {
    const { kharcha, khata } = await requireKharchaEditor(ctx, kharchaId);
    for (const s of await splitsOf(ctx, kharcha._id)) {
      await ctx.db.delete("splits", s._id);
    }
    await ctx.db.delete("kharchas", kharcha._id);
    await ctx.db.patch("khatas", khata._id, {
      totalSpent: Math.max(0, round2(khata.totalSpent - kharcha.amount)),
      kharchaCount: Math.max(0, khata.kharchaCount - 1),
      updatedAt: Date.now(),
    });
    return null;
  },
});
