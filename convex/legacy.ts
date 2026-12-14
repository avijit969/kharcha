import { v } from "convex/values";
import type { GenericDatabaseWriter, GenericDataModel } from "convex/server";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import {
  internalMutation,
  internalQuery,
  type MutationCtx,
} from "./_generated/server";
import {
  isLegacy,
  num,
  str,
  toCategory,
  toInviteStatus,
  toNotificationType,
  toPaymentMode,
  toRole,
  toSettleMode,
  toTime,
  toUsername,
} from "./lib/legacy";

// One-off move of the Supabase rows imported into this deployment as-is.
//
//   npx convex run legacy:run           # starts it; it schedules itself on
//   npx convex run legacy:status        # → every count 0 when it's done
//
// Then remove `schemaValidation: false` from schema.ts.
//
// Rows in tables whose name the schema kept (users, members, splits,
// settlements, invites, notifications) are replaced in place, keeping their
// _id; rows in renamed tables (khata → khatas, kharcha → kharchas,
// logged_in_devices → pushTokens) are copied over and deleted. Each row is
// converted and removed in one transaction, so running it again only picks up
// what is left. A row whose references can't be resolved is logged and
// deleted; Supabase still has it.

/** Tables in the order their references need them. */
const PHASES = [
  "users",
  "khata",
  "kharcha",
  "members",
  "splits",
  "settlements",
  "invites",
  "notifications",
  "logged_in_devices",
] as const;
type Phase = (typeof PHASES)[number];

const BATCH = 100;

type Row = Record<string, unknown> & { _id: string; _creationTime: number };
type Ctx = MutationCtx;

export const run = internalMutation({
  args: {
    phase: v.optional(v.number()),
    cursor: v.optional(v.union(v.string(), v.null())),
  },
  returns: v.null(),
  handler: async (ctx, { phase = 0, cursor = null }) => {
    const table = PHASES[phase];
    if (table === undefined) {
      console.log("legacy: done");
      return null;
    }
    // The renamed tables aren't in the schema, so read through an untyped view.
    const raw = ctx.db as unknown as GenericDatabaseWriter<GenericDataModel>;
    const { page, isDone, continueCursor } = await raw
      .query(table)
      .paginate({ cursor, numItems: BATCH });

    let moved = 0;
    let dropped = 0;
    for (const doc of page as Row[]) {
      if (!isLegacy(doc)) continue;
      const ok = await convert(ctx, raw, table, doc);
      if (ok) moved++;
      else {
        dropped++;
        console.warn(`legacy: dropped ${table} ${String(doc.id)}: unresolved reference`);
      }
    }
    console.log(`legacy: ${table} +${moved} moved, ${dropped} dropped`);

    await ctx.scheduler.runAfter(
      0,
      internal.legacy.run,
      isDone ? { phase: phase + 1, cursor: null } : { phase, cursor: continueCursor },
    );
    return null;
  },
});

/** Old-shaped rows left in each table. */
export const status = internalQuery({
  args: {},
  returns: v.record(v.string(), v.number()),
  handler: async (ctx) => {
    const raw = ctx.db as unknown as GenericDatabaseWriter<GenericDataModel>;
    const counts: Record<string, number> = {};
    for (const table of PHASES) {
      let n = 0;
      for await (const doc of raw.query(table)) {
        if (isLegacy(doc as Row)) n++;
      }
      counts[table] = n;
    }
    return counts;
  },
});

// ------------------------------------------------------------------ lookups

async function userOf(ctx: Ctx, uuid: unknown): Promise<Id<"users"> | null> {
  const legacyId = str(uuid);
  if (legacyId === undefined) return null;
  const user = await ctx.db
    .query("users")
    .withIndex("by_legacyId", (q) => q.eq("legacyId", legacyId))
    .first();
  return user?._id ?? null;
}

async function khataOf(ctx: Ctx, uuid: unknown): Promise<Id<"khatas"> | null> {
  const legacyId = str(uuid);
  if (legacyId === undefined) return null;
  const khata = await ctx.db
    .query("khatas")
    .withIndex("by_legacyId", (q) => q.eq("legacyId", legacyId))
    .first();
  return khata?._id ?? null;
}

async function kharchaOf(ctx: Ctx, uuid: unknown) {
  const legacyId = str(uuid);
  if (legacyId === undefined) return null;
  return await ctx.db
    .query("kharchas")
    .withIndex("by_legacyId", (q) => q.eq("legacyId", legacyId))
    .first();
}

// --------------------------------------------------------------- conversion

/** Converts one old row; false if it was dropped instead. */
async function convert(
  ctx: Ctx,
  raw: GenericDatabaseWriter<GenericDataModel>,
  table: Phase,
  doc: Row,
): Promise<boolean> {
  const id = doc._id;
  const created = toTime(doc.created_at, doc._creationTime);
  const drop = async () => {
    await raw.delete(table, id as never);
    return false;
  };

  switch (table) {
    case "users": {
      const email = str(doc.email)?.toLowerCase();
      let username = toUsername(doc.username);
      if (username !== undefined) {
        const taken = await ctx.db
          .query("users")
          .withIndex("by_username", (q) => q.eq("username", username))
          .first();
        if (taken !== null && taken._id !== id) username = undefined;
      }
      await ctx.db.replace("users", id as Id<"users">, {
        name: str(doc.full_name),
        email,
        username,
        legacyId: String(doc.id),
      });
      return true;
    }

    case "khata": {
      const createdBy = await userOf(ctx, doc.created_by);
      if (createdBy === null) return await drop();
      await ctx.db.insert("khatas", {
        name: str(doc.name) ?? "Untitled khata",
        description: str(doc.description),
        createdBy,
        totalSpent: 0,
        kharchaCount: 0,
        updatedAt: toTime(doc.updated_at, created),
        legacyId: String(doc.id),
      });
      await raw.delete(table, id as never);
      return true;
    }

    case "kharcha": {
      const khataId = await khataOf(ctx, doc.khata_id);
      const paidBy = await userOf(ctx, doc.created_by);
      if (khataId === null || paidBy === null) return await drop();
      const amount = num(doc.amount);
      await ctx.db.insert("kharchas", {
        khataId,
        name: str(doc.name) ?? "Expense",
        amount,
        category: toCategory(doc.type),
        paymentMode: toPaymentMode(doc.payment_mode),
        paidBy,
        spentAt: created,
        updatedAt: doc.updated_at ? toTime(doc.updated_at, created) : undefined,
        legacyId: String(doc.id),
      });
      const khata = await ctx.db.get("khatas", khataId);
      if (khata !== null) {
        await ctx.db.patch("khatas", khataId, {
          totalSpent: Math.round((khata.totalSpent + amount) * 100) / 100,
          kharchaCount: khata.kharchaCount + 1,
        });
      }
      await raw.delete(table, id as never);
      return true;
    }

    case "members": {
      const khataId = await khataOf(ctx, doc.khata_id);
      const userId = await userOf(ctx, doc.user_id);
      if (khataId === null || userId === null) return await drop();
      const existing = await ctx.db
        .query("members")
        .withIndex("by_khata_and_user", (q) =>
          q.eq("khataId", khataId).eq("userId", userId),
        )
        .first();
      if (existing !== null) return await drop();
      await ctx.db.replace("members", id as Id<"members">, { khataId, userId, role: toRole(doc.role) });
      return true;
    }

    case "splits": {
      const kharcha = await kharchaOf(ctx, doc.kharcha_id);
      const userId = await userOf(ctx, doc.user_id);
      if (kharcha === null || userId === null) return await drop();
      await ctx.db.replace("splits", id as Id<"splits">, {
        kharchaId: kharcha._id,
        khataId: kharcha.khataId,
        userId,
        amount: num(doc.amount),
      });
      return true;
    }

    case "settlements": {
      const khataId = await khataOf(ctx, doc.khata_id);
      const payerId = await userOf(ctx, doc.payer_id);
      const payeeId = await userOf(ctx, doc.payee_id);
      if (khataId === null || payerId === null || payeeId === null) {
        return await drop();
      }
      await ctx.db.replace("settlements", id as Id<"settlements">, {
        khataId,
        payerId,
        payeeId,
        amount: num(doc.amount),
        paymentMode: toSettleMode(doc.payment_mode),
        note: str(doc.description),
        settledAt: toTime(doc.transaction_date, created),
      });
      return true;
    }

    case "invites": {
      const khataId = await khataOf(ctx, doc.khata_id);
      const invitedBy = await userOf(ctx, doc.invited_by_id);
      const invitedUserId = await userOf(ctx, doc.invited_to_id);
      if (khataId === null || invitedBy === null || invitedUserId === null) {
        return await drop();
      }
      await ctx.db.replace("invites", id as Id<"invites">, {
        khataId,
        invitedBy,
        invitedUserId,
        status: toInviteStatus(doc.status),
      });
      return true;
    }

    case "notifications": {
      const userId = await userOf(ctx, doc.user_id);
      if (userId === null) return await drop();
      const data =
        doc.data !== null && typeof doc.data === "object"
          ? (doc.data as Record<string, unknown>)
          : {};
      const khataId = await khataOf(ctx, data.khata_id ?? data.khataId);
      await ctx.db.replace("notifications", id as Id<"notifications">, {
        userId,
        title: str(doc.title) ?? "Kharcha",
        body: str(doc.body) ?? "",
        type: toNotificationType(doc.type),
        url: khataId === null ? undefined : `/khata/${khataId}`,
        viewed: doc.is_viewed === true,
      });
      return true;
    }

    case "logged_in_devices": {
      const userId = await userOf(ctx, doc.user_id);
      const token = str(doc.expo_push_token);
      if (userId === null || token === undefined) return await drop();
      const existing = await ctx.db
        .query("pushTokens")
        .withIndex("by_token", (q) => q.eq("token", token))
        .first();
      if (existing === null) {
        await ctx.db.insert("pushTokens", {
          userId,
          token,
          deviceName: str(doc.device_name),
        });
      }
      await raw.delete(table, id as never);
      return true;
    }
  }
}
