import type { Infer } from "convex/values";
import type { Doc, Id } from "../_generated/dataModel";
import type { QueryCtx } from "../_generated/server";
import type { vUserSummary } from "./validators";

export type UserSummary = Infer<typeof vUserSummary>;

/** A display name for a user: their name, else their email's local part. */
export function displayName(user: Doc<"users"> | null): string {
  if (user === null) return "Deleted user";
  const name = user.name?.trim();
  if (name) return name;
  if (user.email) return user.email.split("@")[0];
  return "Kharcha user";
}

export async function toUserSummary(
  ctx: QueryCtx,
  userId: Id<"users">,
  user: Doc<"users"> | null,
): Promise<UserSummary> {
  return {
    _id: userId,
    name: displayName(user),
    username: user?.username ?? null,
    avatarUrl: user?.avatarId ? await ctx.storage.getUrl(user.avatarId) : null,
  };
}

/** Loads and memoizes user summaries within one function call. */
export class UserSummaries {
  private cache = new Map<Id<"users">, Promise<UserSummary>>();
  constructor(private ctx: QueryCtx) {}

  get(userId: Id<"users">): Promise<UserSummary> {
    let summary = this.cache.get(userId);
    if (summary === undefined) {
      summary = this.ctx.db
        .get("users", userId)
        .then((user) => toUserSummary(this.ctx, userId, user));
      this.cache.set(userId, summary);
    }
    return summary;
  }
}
