import { ConvexError } from "convex/values";

/**
 * The sentence to show for a failed call.
 *
 * Backend functions throw `ConvexError("You are not a member of this khata")`
 * for things the person can act on; that message is shown as-is. Anything
 * else (a network drop, a bug) gets the caller's fallback, never a stack
 * trace or "[CONVEX M(...)] Server Error".
 */
export function friendlyError(error: unknown, fallback = "Something went wrong. Please try again."): string {
  if (error instanceof ConvexError) {
    const data = error.data as unknown;
    if (typeof data === "string" && data.trim()) return data;
    if (data && typeof data === "object" && "message" in data && typeof data.message === "string") {
      return data.message;
    }
  }
  return fallback;
}
