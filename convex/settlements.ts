import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { getMembership, requireKhata, requireMember } from "./lib/auth";
import { cleanAmount, formatRupees } from "./lib/money";
import { notifyUsers } from "./lib/notify";
import { displayName, UserSummaries } from "./lib/users";
import { vSettlementPaymentMode, vUserSummary } from "./lib/validators";

export const create = mutation({
  args: {
    khataId: v.id("khatas"),
    payerId: v.id("users"),
    payeeId: v.id("users"),
    amount: v.number(),
    paymentMode: vSettlementPaymentMode,
    note: v.optional(v.string()),
  },
  returns: v.id("settlements"),
  handler: async (ctx, args) => {
    const membership = await requireMember(ctx, args.khataId);
    const me = membership.userId;
    const khata = await requireKhata(ctx, args.khataId);
    if (args.payerId === args.payeeId) {
      throw new ConvexError("Payer and payee must be different people");
    }
    for (const userId of [args.payerId, args.payeeId]) {
      if ((await getMembership(ctx, args.khataId, userId)) === null) {
        throw new ConvexError("Payer and payee must both be khata members");
      }
    }
    const amount = cleanAmount(args.amount);
    const note = args.note?.trim();
    if (note !== undefined && note.length > 200) {
      throw new ConvexError("Note must be at most 200 characters");
    }
    const now = Date.now();
    const settlementId = await ctx.db.insert("settlements", {
      khataId: args.khataId,
      payerId: args.payerId,
      payeeId: args.payeeId,
      amount,
      paymentMode: args.paymentMode,
      note: note === "" ? undefined : note,
      settledAt: now,
    });
    await ctx.db.patch("khatas", args.khataId, { updatedAt: now });

    if (args.payeeId !== me) {
      const payer = await ctx.db.get("users", args.payerId);
      await notifyUsers(ctx, [args.payeeId], {
        type: "settlement",
        title: `${displayName(payer)} paid you ₹${formatRupees(amount)}`,
        body: `Settlement in ${khata.name}`,
        url: `/khata/${args.khataId}`,
      });
    }
    return settlementId;
  },
});

export const list = query({
  args: { khataId: v.id("khatas") },
  returns: v.array(
    v.object({
      _id: v.id("settlements"),
      amount: v.number(),
      paymentMode: v.string(),
      note: v.union(v.string(), v.null()),
      settledAt: v.number(),
      payer: vUserSummary,
      payee: vUserSummary,
    }),
  ),
  handler: async (ctx, { khataId }) => {
    await requireMember(ctx, khataId);
    const settlements = await ctx.db
      .query("settlements")
      .withIndex("by_khata_and_settledAt", (q) => q.eq("khataId", khataId))
      .order("desc")
      .take(100);
    const users = new UserSummaries(ctx);
    return await Promise.all(
      settlements.map(async (s) => ({
        _id: s._id,
        amount: s.amount,
        paymentMode: s.paymentMode,
        note: s.note ?? null,
        settledAt: s.settledAt,
        payer: await users.get(s.payerId),
        payee: await users.get(s.payeeId),
      })),
    );
  },
});

export const remove = mutation({
  args: { settlementId: v.id("settlements") },
  returns: v.null(),
  handler: async (ctx, { settlementId }) => {
    const settlement = await ctx.db.get("settlements", settlementId);
    if (settlement === null) throw new ConvexError("Settlement not found");
    const membership = await requireMember(ctx, settlement.khataId);
    if (
      settlement.payerId !== membership.userId &&
      membership.role !== "admin"
    ) {
      throw new ConvexError("Only the payer or a khata admin can delete this");
    }
    await ctx.db.delete("settlements", settlementId);
    await ctx.db.patch("khatas", settlement.khataId, { updatedAt: Date.now() });
    return null;
  },
});
