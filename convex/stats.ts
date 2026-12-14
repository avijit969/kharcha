import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { query, type QueryCtx } from "./_generated/server";
import { requireKhata, requireMember, requireUserId } from "./lib/auth";
import { istDateKey, istMonthRange, istWindow } from "./lib/dates";
import { MAX_KHATAS, MAX_SPLITS_READ } from "./lib/limits";
import { khataMembers } from "./lib/members";
import { round2 } from "./lib/money";
import { UserSummaries } from "./lib/users";
import { vDays, vUserSummary } from "./lib/validators";

// Reports are fetched once (not subscribed), and take `now` from the client so
// the queries stay deterministic.

const MAX_RANGE_KHARCHAS_PER_KHATA = 3000;

const vDaily = v.array(v.object({ date: v.string(), amount: v.number() }));
const vByCategory = v.array(
  v.object({ category: v.string(), amount: v.number() }),
);

type Ranges = ReturnType<typeof ranges>;

function ranges(now: number, days: number) {
  const window = istWindow(now, days);
  const month = istMonthRange(now);
  return {
    window,
    month,
    start: Math.min(window.start, month.start),
    end: Math.max(window.end, month.end),
  };
}

/** Kharchas of a khata within the union of the window and the month. */
async function kharchasInRange(
  ctx: QueryCtx,
  khataId: Id<"khatas">,
  r: Ranges,
): Promise<Doc<"kharchas">[]> {
  return await ctx.db
    .query("kharchas")
    .withIndex("by_khata_and_spentAt", (q) =>
      q.eq("khataId", khataId).gte("spentAt", r.start).lt("spentAt", r.end),
    )
    .take(MAX_RANGE_KHARCHAS_PER_KHATA);
}

const inWindow = (k: Doc<"kharchas">, r: Ranges) =>
  k.spentAt >= r.window.start && k.spentAt < r.window.end;

/** daily / byCategory / windowTotal / thisMonth over a set of kharchas. */
function summarize(kharchas: Doc<"kharchas">[], r: Ranges) {
  const daily = new Map<string, number>(r.window.keys.map((k) => [k, 0]));
  const byCategory = new Map<string, number>();
  let windowTotal = 0;
  let thisMonth = 0;
  for (const k of kharchas) {
    if (k.spentAt >= r.month.start && k.spentAt < r.month.end) {
      thisMonth += k.amount;
    }
    if (!inWindow(k, r)) continue;
    windowTotal += k.amount;
    const key = istDateKey(k.spentAt);
    daily.set(key, (daily.get(key) ?? 0) + k.amount);
    byCategory.set(k.category, (byCategory.get(k.category) ?? 0) + k.amount);
  }
  return {
    windowTotal: round2(windowTotal),
    thisMonth: round2(thisMonth),
    daily: r.window.keys.map((date) => ({
      date,
      amount: round2(daily.get(date) ?? 0),
    })),
    byCategory: [...byCategory.entries()]
      .map(([category, amount]) => ({ category, amount: round2(amount) }))
      .sort((a, b) => b.amount - a.amount),
  };
}

export const overview = query({
  args: { now: v.number(), days: vDays },
  returns: v.object({
    totalSpent: v.number(),
    myShare: v.number(),
    windowTotal: v.number(),
    thisMonth: v.number(),
    daily: vDaily,
    byCategory: vByCategory,
    recent: v.array(
      v.object({
        _id: v.id("kharchas"),
        name: v.string(),
        amount: v.number(),
        category: v.string(),
        spentAt: v.number(),
        khataId: v.id("khatas"),
        khataName: v.string(),
        paidBy: vUserSummary,
      }),
    ),
  }),
  handler: async (ctx, { now, days }) => {
    const userId = await requireUserId(ctx);
    const r = ranges(now, days);
    const memberships = await ctx.db
      .query("members")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .take(MAX_KHATAS);
    const khatas = (
      await Promise.all(memberships.map((m) => ctx.db.get("khatas", m.khataId)))
    ).filter((k) => k !== null);

    let totalSpent = 0;
    let myShare = 0;
    const all: Doc<"kharchas">[] = [];
    const recent: Doc<"kharchas">[] = [];
    await Promise.all(
      khatas.map(async (khata) => {
        totalSpent += khata.totalSpent;
        const [inRange, latest] = await Promise.all([
          kharchasInRange(ctx, khata._id, r),
          ctx.db
            .query("kharchas")
            .withIndex("by_khata_and_spentAt", (q) =>
              q.eq("khataId", khata._id),
            )
            .order("desc")
            .take(5),
        ]);
        all.push(...inRange);
        recent.push(...latest);
        const windowIds = new Set(
          inRange.filter((k) => inWindow(k, r)).map((k) => k._id),
        );
        if (windowIds.size === 0) return;
        const mySplits = await ctx.db
          .query("splits")
          .withIndex("by_khata_and_user", (q) =>
            q.eq("khataId", khata._id).eq("userId", userId),
          )
          .order("desc")
          .take(MAX_SPLITS_READ);
        for (const s of mySplits) {
          if (windowIds.has(s.kharchaId)) myShare += s.amount;
        }
      }),
    );

    const khataNames = new Map(khatas.map((k) => [k._id, k.name]));
    const users = new UserSummaries(ctx);
    const latest = recent.sort((a, b) => b.spentAt - a.spentAt).slice(0, 5);
    return {
      totalSpent: round2(totalSpent),
      myShare: round2(myShare),
      ...summarize(all, r),
      recent: await Promise.all(
        latest.map(async (k) => ({
          _id: k._id,
          name: k.name,
          amount: k.amount,
          category: k.category,
          spentAt: k.spentAt,
          khataId: k.khataId,
          khataName: khataNames.get(k.khataId) ?? "",
          paidBy: await users.get(k.paidBy),
        })),
      ),
    };
  },
});

export const khata = query({
  args: { khataId: v.id("khatas"), now: v.number(), days: vDays },
  returns: v.object({
    windowTotal: v.number(),
    thisMonth: v.number(),
    daily: vDaily,
    byCategory: vByCategory,
    byMember: v.array(
      vUserSummary.extend({ paid: v.number(), share: v.number() }),
    ),
  }),
  handler: async (ctx, { khataId, now, days }) => {
    await requireMember(ctx, khataId);
    await requireKhata(ctx, khataId);
    const r = ranges(now, days);
    const [kharchas, members] = await Promise.all([
      kharchasInRange(ctx, khataId, r),
      khataMembers(ctx, khataId),
    ]);

    const paid = new Map<Id<"users">, number>();
    const share = new Map<Id<"users">, number>();
    for (const m of members) {
      paid.set(m.userId, 0);
      share.set(m.userId, 0);
    }
    const windowKharchas = kharchas.filter((k) => inWindow(k, r));
    for (const k of windowKharchas) {
      paid.set(k.paidBy, (paid.get(k.paidBy) ?? 0) + k.amount);
    }
    if (windowKharchas.length > 0) {
      const windowIds = new Set(windowKharchas.map((k) => k._id));
      const splits = await ctx.db
        .query("splits")
        .withIndex("by_khata", (q) => q.eq("khataId", khataId))
        .order("desc")
        .take(MAX_SPLITS_READ);
      for (const s of splits) {
        if (windowIds.has(s.kharchaId)) {
          share.set(s.userId, (share.get(s.userId) ?? 0) + s.amount);
        }
      }
    }

    const userIds = [...new Set([...paid.keys(), ...share.keys()])];
    const users = new UserSummaries(ctx);
    const byMember = await Promise.all(
      userIds.map(async (id) => ({
        ...(await users.get(id)),
        paid: round2(paid.get(id) ?? 0),
        share: round2(share.get(id) ?? 0),
      })),
    );
    byMember.sort((a, b) => b.paid - a.paid || b.share - a.share);
    return { ...summarize(kharchas, r), byMember };
  },
});
