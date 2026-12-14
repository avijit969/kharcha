import type { Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";

// Helpers for the one-off move of the Supabase-era rows (imported into this
// deployment as-is) onto the current schema. See convex/legacy.ts.

/** A row still in its Supabase shape: those carry their Postgres uuid as `id`. */
export function isLegacy(doc: Record<string, unknown>): boolean {
  return typeof doc.id === "string";
}

/** A Supabase timestamp as epoch ms, or `fallback` if missing or unparsable. */
export function toTime(value: unknown, fallback: number): number {
  if (typeof value !== "string") return fallback;
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? fallback : ms;
}

export function str(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed === "" ? undefined : trimmed;
}

export function num(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

const CATEGORY_VALUES = new Set([
  "food",
  "transport",
  "shopping",
  "healthcare",
  "utilities",
  "entertainment",
  "travel",
  "fuel",
  "others",
]);

export function toCategory(value: unknown): string {
  const v = str(value)?.toLowerCase();
  return v !== undefined && CATEGORY_VALUES.has(v) ? v : "others";
}

export function toPaymentMode(value: unknown): string {
  const v = str(value)?.toLowerCase();
  return v === "online" || v === "card" ? v : "cash";
}

export function toSettleMode(value: unknown): string {
  const v = str(value)?.toLowerCase();
  if (v === "upi" || v === "online") return "upi";
  if (v === "bank_transfer" || v === "bank") return "bank_transfer";
  return "cash";
}

export function toRole(value: unknown): "admin" | "member" {
  return str(value)?.toLowerCase() === "admin" ? "admin" : "member";
}

export function toInviteStatus(value: unknown): "pending" | "accepted" | "declined" {
  const v = str(value)?.toLowerCase();
  if (v === "accepted") return "accepted";
  if (v === "declined" || v === "rejected") return "declined";
  return "pending";
}

export function toNotificationType(
  value: unknown,
): "invite" | "kharcha" | "settlement" | "member" {
  const v = str(value)?.toLowerCase() ?? "";
  if (v.includes("invite")) return "invite";
  if (v.includes("settle")) return "settlement";
  if (v.includes("member")) return "member";
  return "kharcha";
}

const USERNAME_RE = /^[a-z0-9_.]{3,20}$/;

/** A Supabase username if it fits the current rule, lowercased; else none. */
export function toUsername(value: unknown): string | undefined {
  const v = str(value)?.toLowerCase().replace(/^@/, "");
  return v !== undefined && USERNAME_RE.test(v) ? v : undefined;
}

/**
 * Hands a migrated profile to the account that just signed up with its email.
 *
 * Migrated users have no sign-in (Supabase passwords can't be carried over),
 * so their profile, memberships, expenses and the rest wait under a users row
 * with `legacyId` set. When someone signs up with that email, everything that
 * row owns moves to their new user and the row is deleted. It runs once per
 * profile: the claimed account then carries the `legacyId` itself.
 *
 * Emails are not verified, so whoever signs up first with an address gets
 * that address's old data.
 */
export async function claimLegacyProfile(
  ctx: MutationCtx,
  userId: Id<"users">,
  email: string,
): Promise<void> {
  const me = await ctx.db.get("users", userId);
  if (me === null || me.legacyId !== undefined) return;
  const sameEmail = await ctx.db
    .query("users")
    .withIndex("by_email", (q) => q.eq("email", email))
    .take(10);
  const legacy = sameEmail.find(
    (u) => u._id !== userId && u.legacyId !== undefined,
  );
  if (legacy === undefined) return;
  const from = legacy._id;

  // Everything a user owns hangs off their khatas, except invites sent to
  // them and their notifications. Bounded by the size of those khatas.
  const memberships = await ctx.db
    .query("members")
    .withIndex("by_user", (q) => q.eq("userId", from))
    .take(1000);
  for (const membership of memberships) {
    const khataId = membership.khataId;
    const mine = await ctx.db
      .query("members")
      .withIndex("by_khata_and_user", (q) =>
        q.eq("khataId", khataId).eq("userId", userId),
      )
      .unique();
    if (mine === null) {
      await ctx.db.patch("members", membership._id, { userId });
    } else {
      if (membership.role === "admin" && mine.role !== "admin") {
        await ctx.db.patch("members", mine._id, { role: "admin" });
      }
      await ctx.db.delete("members", membership._id);
    }

    const khata = await ctx.db.get("khatas", khataId);
    if (khata !== null && khata.createdBy === from) {
      await ctx.db.patch("khatas", khataId, { createdBy: userId });
    }
    for await (const kharcha of ctx.db
      .query("kharchas")
      .withIndex("by_khata_and_spentAt", (q) => q.eq("khataId", khataId))) {
      if (kharcha.paidBy === from) {
        await ctx.db.patch("kharchas", kharcha._id, { paidBy: userId });
      }
    }
    for await (const split of ctx.db
      .query("splits")
      .withIndex("by_khata_and_user", (q) =>
        q.eq("khataId", khataId).eq("userId", from),
      )) {
      await ctx.db.patch("splits", split._id, { userId });
    }
    for await (const s of ctx.db
      .query("settlements")
      .withIndex("by_khata_and_settledAt", (q) => q.eq("khataId", khataId))) {
      if (s.payerId === from || s.payeeId === from) {
        await ctx.db.patch("settlements", s._id, {
          payerId: s.payerId === from ? userId : s.payerId,
          payeeId: s.payeeId === from ? userId : s.payeeId,
        });
      }
    }
    for await (const invite of ctx.db
      .query("invites")
      .withIndex("by_khata_and_status", (q) => q.eq("khataId", khataId))) {
      if (invite.invitedBy === from) {
        await ctx.db.patch("invites", invite._id, { invitedBy: userId });
      }
    }
  }

  for (const status of ["pending", "accepted", "declined"] as const) {
    const invites = await ctx.db
      .query("invites")
      .withIndex("by_invitee_and_status", (q) =>
        q.eq("invitedUserId", from).eq("status", status),
      )
      .take(1000);
    for (const invite of invites) {
      await ctx.db.patch("invites", invite._id, { invitedUserId: userId });
    }
  }

  const notifications = await ctx.db
    .query("notifications")
    .withIndex("by_user", (q) => q.eq("userId", from))
    .take(2000);
  for (const n of notifications) {
    await ctx.db.patch("notifications", n._id, { userId });
  }

  // Old devices' push tokens belong to the old sign-in; the app registers
  // this device's token again.
  const tokens = await ctx.db
    .query("pushTokens")
    .withIndex("by_user", (q) => q.eq("userId", from))
    .take(100);
  for (const t of tokens) await ctx.db.delete("pushTokens", t._id);

  await ctx.db.delete("users", from);
  await ctx.db.patch("users", userId, {
    legacyId: legacy.legacyId,
    name: me.name ?? legacy.name,
    username: me.username ?? legacy.username,
  });
}
