import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import {
  env,
  internalAction,
  internalMutation,
  internalQuery,
  mutation,
} from "./_generated/server";
import { requireUserId } from "./lib/auth";

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";
/** Expo accepts at most 100 messages per request. */
const CHUNK = 100;

/** Save this device's Expo push token for the signed-in user. */
export const register = mutation({
  args: { token: v.string(), deviceName: v.optional(v.string()) },
  returns: v.null(),
  handler: async (ctx, { token, deviceName }) => {
    const userId = await requireUserId(ctx);
    const trimmed = token.trim();
    if (trimmed === "" || trimmed.length > 300) {
      throw new ConvexError("Invalid push token");
    }
    const existing = await ctx.db
      .query("pushTokens")
      .withIndex("by_token", (q) => q.eq("token", trimmed))
      .take(10);
    const [first, ...duplicates] = existing;
    for (const d of duplicates) await ctx.db.delete("pushTokens", d._id);
    if (first === undefined) {
      await ctx.db.insert("pushTokens", { userId, token: trimmed, deviceName });
    } else {
      await ctx.db.patch("pushTokens", first._id, { userId, deviceName });
    }
    return null;
  },
});

/** Forget this device's token (call before signing out). */
export const unregister = mutation({
  args: { token: v.string() },
  returns: v.null(),
  handler: async (ctx, { token }) => {
    const userId = await requireUserId(ctx);
    const rows = await ctx.db
      .query("pushTokens")
      .withIndex("by_token", (q) => q.eq("token", token.trim()))
      .take(10);
    for (const row of rows) {
      if (row.userId === userId) await ctx.db.delete("pushTokens", row._id);
    }
    return null;
  },
});

export const tokensForUsers = internalQuery({
  args: { userIds: v.array(v.id("users")) },
  returns: v.array(v.string()),
  handler: async (ctx, { userIds }) => {
    const tokens = new Set<string>();
    for (const userId of userIds) {
      const rows = await ctx.db
        .query("pushTokens")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .take(20);
      for (const row of rows) tokens.add(row.token);
    }
    return [...tokens];
  },
});

export const removeTokens = internalMutation({
  args: { tokens: v.array(v.string()) },
  returns: v.null(),
  handler: async (ctx, { tokens }) => {
    for (const token of tokens) {
      const rows = await ctx.db
        .query("pushTokens")
        .withIndex("by_token", (q) => q.eq("token", token))
        .take(10);
      for (const row of rows) await ctx.db.delete("pushTokens", row._id);
    }
    return null;
  },
});

type ExpoTicket = {
  status: "ok" | "error";
  message?: string;
  details?: { error?: string };
};

export const sendToUsers = internalAction({
  args: {
    userIds: v.array(v.id("users")),
    title: v.string(),
    body: v.string(),
    url: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, { userIds, title, body, url }) => {
    const tokens: string[] = await ctx.runQuery(internal.push.tokensForUsers, {
      userIds,
    });
    if (tokens.length === 0) return null;

    const headers: Record<string, string> = {
      Accept: "application/json",
      "Accept-Encoding": "gzip, deflate",
      "Content-Type": "application/json",
    };
    if (env.EXPO_ACCESS_TOKEN) {
      headers.Authorization = `Bearer ${env.EXPO_ACCESS_TOKEN}`;
    }

    const invalid: string[] = [];
    for (let i = 0; i < tokens.length; i += CHUNK) {
      const chunk = tokens.slice(i, i + CHUNK);
      const messages = chunk.map((to) => ({
        to,
        title,
        body,
        sound: "default",
        data: { url },
      }));
      try {
        const response = await fetch(EXPO_PUSH_URL, {
          method: "POST",
          headers,
          body: JSON.stringify(messages),
        });
        if (!response.ok) {
          console.error(
            `Expo push failed: ${response.status} ${await response.text()}`,
          );
          continue;
        }
        const json = (await response.json()) as { data?: ExpoTicket[] };
        (json.data ?? []).forEach((ticket, index) => {
          if (
            ticket.status === "error" &&
            ticket.details?.error === "DeviceNotRegistered"
          ) {
            invalid.push(chunk[index]);
          } else if (ticket.status === "error") {
            console.warn(`Expo push error: ${ticket.message ?? "unknown"}`);
          }
        });
      } catch (error) {
        console.error("Expo push request failed", error);
      }
    }
    if (invalid.length > 0) {
      await ctx.runMutation(internal.push.removeTokens, { tokens: invalid });
    }
    return null;
  },
});
