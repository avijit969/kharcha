import type { Infer } from "convex/values";
import { internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import type { vNotificationType } from "../schema";

/**
 * Insert an in-app notification for each user and schedule a push
 * notification to their devices.
 */
export async function notifyUsers(
  ctx: MutationCtx,
  userIds: Id<"users">[],
  notification: {
    title: string;
    body: string;
    type: Infer<typeof vNotificationType>;
    url?: string;
  },
): Promise<void> {
  const recipients = [...new Set(userIds)];
  if (recipients.length === 0) return;
  for (const userId of recipients) {
    await ctx.db.insert("notifications", {
      userId,
      title: notification.title,
      body: notification.body,
      type: notification.type,
      url: notification.url,
      viewed: false,
    });
  }
  await ctx.scheduler.runAfter(0, internal.push.sendToUsers, {
    userIds: recipients,
    title: notification.title,
    body: notification.body,
    url: notification.url,
  });
}
