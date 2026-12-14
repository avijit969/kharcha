import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const vRole = v.union(v.literal("admin"), v.literal("member"));
export const vInviteStatus = v.union(
  v.literal("pending"),
  v.literal("accepted"),
  v.literal("declined"),
);
export const vNotificationType = v.union(
  v.literal("invite"),
  v.literal("kharcha"),
  v.literal("settlement"),
  v.literal("member"),
);

export default defineSchema({
  // App profile only. Auth identities (the sign-in email/password) live in the
  // Convex Auth components mounted in convex.config.ts.
  users: defineTable({
    name: v.optional(v.string()),
    // Copy of the sign-up email, for display and search.
    email: v.optional(v.string()),
    // Optional public handle, lowercase [a-z0-9_.]{3,20}.
    username: v.optional(v.string()),
    avatarId: v.optional(v.id("_storage")),
    legacyId: v.optional(v.string()),
  })
    .index("by_email", ["email"])
    .index("by_username", ["username"])
    .index("by_legacyId", ["legacyId"])
    .searchIndex("search_name", { searchField: "name" })
    .searchIndex("search_username", { searchField: "username" }),

  khatas: defineTable({
    name: v.string(),
    description: v.optional(v.string()),
    coverImageId: v.optional(v.id("_storage")),
    createdBy: v.id("users"),
    // Denormalized sum of kharcha amounts / count, kept in sync on every
    // kharcha write.
    totalSpent: v.number(),
    kharchaCount: v.number(),
    updatedAt: v.number(),
    legacyId: v.optional(v.string()),
  }).index("by_legacyId", ["legacyId"]),

  members: defineTable({
    khataId: v.id("khatas"),
    userId: v.id("users"),
    role: vRole,
  })
    .index("by_khata_and_user", ["khataId", "userId"])
    .index("by_user", ["userId"]),

  kharchas: defineTable({
    khataId: v.id("khatas"),
    name: v.string(),
    amount: v.number(),
    // food|transport|shopping|healthcare|utilities|entertainment|travel|fuel|others
    category: v.string(),
    // cash|online|card
    paymentMode: v.string(),
    paidBy: v.id("users"),
    spentAt: v.number(),
    updatedAt: v.optional(v.number()),
    legacyId: v.optional(v.string()),
  })
    .index("by_khata_and_spentAt", ["khataId", "spentAt"])
    .index("by_legacyId", ["legacyId"]),

  splits: defineTable({
    kharchaId: v.id("kharchas"),
    khataId: v.id("khatas"),
    userId: v.id("users"),
    amount: v.number(),
  })
    .index("by_kharcha", ["kharchaId"])
    .index("by_khata", ["khataId"])
    .index("by_khata_and_user", ["khataId", "userId"]),

  settlements: defineTable({
    khataId: v.id("khatas"),
    payerId: v.id("users"),
    payeeId: v.id("users"),
    amount: v.number(),
    // cash|upi|bank_transfer
    paymentMode: v.string(),
    note: v.optional(v.string()),
    settledAt: v.number(),
  }).index("by_khata_and_settledAt", ["khataId", "settledAt"]),

  invites: defineTable({
    khataId: v.id("khatas"),
    invitedBy: v.id("users"),
    invitedUserId: v.id("users"),
    status: vInviteStatus,
  })
    .index("by_invitee_and_status", ["invitedUserId", "status"])
    .index("by_khata_and_status", ["khataId", "status"])
    .index("by_khata_and_invitee", ["khataId", "invitedUserId"]),

  notifications: defineTable({
    userId: v.id("users"),
    title: v.string(),
    body: v.string(),
    type: vNotificationType,
    // An app route such as "/invite/<id>" or "/khata/<id>".
    url: v.optional(v.string()),
    viewed: v.boolean(),
  })
    .index("by_user", ["userId"])
    .index("by_user_and_viewed", ["userId", "viewed"]),

  pushTokens: defineTable({
    userId: v.id("users"),
    token: v.string(),
    deviceName: v.optional(v.string()),
  })
    .index("by_user", ["userId"])
    .index("by_token", ["token"]),
},
  // TEMPORARY: off while convex/legacy.ts converts the Supabase rows imported
  // into this deployment (they don't match these tables yet). Remove once
  // `npx convex run legacy:status` reports all zeros.
  { schemaValidation: false },
);
