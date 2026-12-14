import { v } from "convex/values";

export const vUserSummary = v.object({
  _id: v.id("users"),
  name: v.string(),
  username: v.union(v.string(), v.null()),
  avatarUrl: v.union(v.string(), v.null()),
});

export const vCategory = v.union(
  v.literal("food"),
  v.literal("transport"),
  v.literal("shopping"),
  v.literal("healthcare"),
  v.literal("utilities"),
  v.literal("entertainment"),
  v.literal("travel"),
  v.literal("fuel"),
  v.literal("others"),
);

export const vKharchaPaymentMode = v.union(
  v.literal("cash"),
  v.literal("online"),
  v.literal("card"),
);

export const vSettlementPaymentMode = v.union(
  v.literal("cash"),
  v.literal("upi"),
  v.literal("bank_transfer"),
);

export const vDays = v.union(v.literal(7), v.literal(30), v.literal(90));
