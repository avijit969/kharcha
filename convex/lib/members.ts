import type { Doc, Id } from "../_generated/dataModel";
import type { QueryCtx } from "../_generated/server";
import { MAX_MEMBERS } from "./limits";

/** All members of a khata, oldest membership first. */
export async function khataMembers(
  ctx: QueryCtx,
  khataId: Id<"khatas">,
): Promise<Doc<"members">[]> {
  const members = await ctx.db
    .query("members")
    .withIndex("by_khata_and_user", (q) => q.eq("khataId", khataId))
    .take(MAX_MEMBERS);
  return members.sort((a, b) => a._creationTime - b._creationTime);
}
