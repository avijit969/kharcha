import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError } from "convex/values";
import type { Doc, Id } from "../_generated/dataModel";
import type { QueryCtx } from "../_generated/server";

/** The signed-in user's id, or throw. */
export async function requireUserId(ctx: QueryCtx): Promise<Id<"users">> {
  const userId = await getAuthUserId(ctx);
  if (userId === null) {
    throw new ConvexError("You must be signed in");
  }
  return userId;
}

/** A user's membership in a khata, or null. */
export async function getMembership(
  ctx: QueryCtx,
  khataId: Id<"khatas">,
  userId: Id<"users">,
): Promise<Doc<"members"> | null> {
  return await ctx.db
    .query("members")
    .withIndex("by_khata_and_user", (q) =>
      q.eq("khataId", khataId).eq("userId", userId),
    )
    .unique();
}

/**
 * The caller's membership in the khata. Throws when signed out, when the khata
 * does not exist (or is being deleted) and when the caller is not a member.
 */
export async function requireMember(
  ctx: QueryCtx,
  khataId: Id<"khatas">,
): Promise<Doc<"members">> {
  const userId = await requireUserId(ctx);
  const khata = await ctx.db.get("khatas", khataId);
  if (khata === null) {
    throw new ConvexError("Khata not found");
  }
  const membership = await getMembership(ctx, khataId, userId);
  if (membership === null) {
    throw new ConvexError("You are not a member of this khata");
  }
  return membership;
}

/** Like {@link requireMember}, but the caller must be an admin. */
export async function requireAdmin(
  ctx: QueryCtx,
  khataId: Id<"khatas">,
): Promise<Doc<"members">> {
  const membership = await requireMember(ctx, khataId);
  if (membership.role !== "admin") {
    throw new ConvexError("Only a khata admin can do that");
  }
  return membership;
}

/** Load a khata or throw. */
export async function requireKhata(
  ctx: QueryCtx,
  khataId: Id<"khatas">,
): Promise<Doc<"khatas">> {
  const khata = await ctx.db.get("khatas", khataId);
  if (khata === null) {
    throw new ConvexError("Khata not found");
  }
  return khata;
}
