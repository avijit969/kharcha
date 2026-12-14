import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

const nullableString = v.union(v.string(), v.null());
const nullableNumber = v.union(v.number(), v.null());
const row = { id: v.string(), created_at: v.string() };

export default defineSchema({
  users: defineTable({
    ...row,
    avatar: nullableString,
    email: nullableString,
    full_name: nullableString,
    username: nullableString,
  }).index("by_legacy_id", ["id"]),

  khata: defineTable({
    ...row,
    cover_image: nullableString,
    created_by: nullableString,
    description: nullableString,
    name: nullableString,
    updated_at: nullableString,
  }).index("by_legacy_id", ["id"]),

  members: defineTable({
    ...row,
    khata_id: nullableString,
    role: nullableString,
    user_id: nullableString,
  })
    .index("by_legacy_id", ["id"])
    .index("by_khata_and_user", ["khata_id", "user_id"])
    .index("by_user", ["user_id"]),

  kharcha: defineTable({
    ...row,
    amount: nullableNumber,
    created_at: nullableString,
    created_by: nullableString,
    khata_id: nullableString,
    name: nullableString,
    payment_mode: nullableString,
    type: nullableString,
    updated_at: nullableString,
  })
    .index("by_legacy_id", ["id"])
    .index("by_khata_and_date", ["khata_id", "created_at"]),

  splits: defineTable({
    ...row,
    amount: v.number(),
    kharcha_id: v.string(),
    khata_id: nullableString,
    user_id: v.string(),
  })
    .index("by_legacy_id", ["id"])
    .index("by_kharcha", ["kharcha_id"]),

  settlements: defineTable({
    ...row,
    amount: v.number(),
    description: nullableString,
    khata_id: v.string(),
    payee_id: v.string(),
    payer_id: v.string(),
    payment_mode: nullableString,
    transaction_date: v.string(),
  })
    .index("by_legacy_id", ["id"])
    .index("by_khata_and_date", ["khata_id", "transaction_date"]),

  invites: defineTable({
    ...row,
    invited_by_id: nullableString,
    invited_to_id: nullableString,
    khata_id: nullableString,
    status: nullableString,
  })
    .index("by_legacy_id", ["id"])
    .index("by_invitee", ["invited_to_id"])
    .index("by_khata_and_invitee", ["khata_id", "invited_to_id"]),

  notifications: defineTable({
    ...row,
    body: nullableString,
    data: v.any(),
    is_viewed: v.union(v.boolean(), v.null()),
    title: nullableString,
    type: nullableString,
    user_id: nullableString,
  })
    .index("by_legacy_id", ["id"])
    .index("by_user_and_date", ["user_id", "created_at"]),

  logged_in_devices: defineTable({
    id: v.string(),
    device_name: nullableString,
    expo_push_token: nullableString,
    logged_in_at: v.string(),
    user_id: nullableString,
  })
    .index("by_legacy_id", ["id"])
    .index("by_user_and_device", ["user_id", "device_name"]),
});
