import { v } from "convex/values";
import { query } from "./_generated/server";
import { requireKhata, requireMember } from "./lib/auth";
import {
  MAX_KHARCHAS_READ,
  MAX_SETTLEMENTS_READ,
  MAX_SPLITS_READ,
} from "./lib/limits";
import { khataMembers } from "./lib/members";
import { round2 } from "./lib/money";
import { computeBalances } from "./lib/settlement";
import { UserSummaries } from "./lib/users";
import { vUserSummary } from "./lib/validators";

export const forKhata = query({
  args: { khataId: v.id("khatas") },
  returns: v.object({
    totalSpent: v.number(),
    members: v.array(
      vUserSummary.extend({
        paid: v.number(),
        share: v.number(),
        settledOut: v.number(),
        settledIn: v.number(),
        net: v.number(),
      }),
    ),
    debts: v.array(
      v.object({ from: vUserSummary, to: vUserSummary, amount: v.number() }),
    ),
    me: v.object({
      net: v.number(),
      youOwe: v.number(),
      owedToYou: v.number(),
    }),
  }),
  handler: async (ctx, { khataId }) => {
    const membership = await requireMember(ctx, khataId);
    const khata = await requireKhata(ctx, khataId);
    const [members, kharchas, splits, settlements] = await Promise.all([
      khataMembers(ctx, khataId),
      ctx.db
        .query("kharchas")
        .withIndex("by_khata_and_spentAt", (q) => q.eq("khataId", khataId))
        .take(MAX_KHARCHAS_READ),
      ctx.db
        .query("splits")
        .withIndex("by_khata", (q) => q.eq("khataId", khataId))
        .take(MAX_SPLITS_READ),
      ctx.db
        .query("settlements")
        .withIndex("by_khata_and_settledAt", (q) => q.eq("khataId", khataId))
        .take(MAX_SETTLEMENTS_READ),
    ]);
    const memberIds = members.map((m) => m.userId);
    const result = computeBalances({ memberIds, kharchas, splits, settlements });

    // Current members always show; former members only while they still have
    // an open balance.
    const current = new Set(memberIds);
    const shown = result.balances.filter(
      (b) => current.has(b.userId) || Math.abs(b.net) >= 0.01,
    );
    const users = new UserSummaries(ctx);
    const mine = result.balances.find((b) => b.userId === membership.userId);
    const net = mine?.net ?? 0;
    return {
      // Prefer the denormalized total; it matches the khata list.
      totalSpent: khata.totalSpent,
      members: await Promise.all(
        shown.map(async (b) => ({
          ...(await users.get(b.userId)),
          paid: b.paid,
          share: b.share,
          settledOut: b.settledOut,
          settledIn: b.settledIn,
          net: b.net,
        })),
      ),
      debts: await Promise.all(
        result.debts.map(async (d) => ({
          from: await users.get(d.from),
          to: await users.get(d.to),
          amount: d.amount,
        })),
      ),
      me: {
        net,
        youOwe: net < 0 ? round2(-net) : 0,
        owedToYou: net > 0 ? round2(net) : 0,
      },
    };
  },
});
