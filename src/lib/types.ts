import type { Id } from "@convex/_generated/dataModel";

/**
 * Shapes the backend returns, named once so screens and sheets that pass them
 * to each other agree. They mirror convex/ return values (see the module
 * named on each); if a query's shape changes, change it here too.
 */

/** Every person the API returns (users.ts, khatas.ts, …). */
export type UserSummary = {
  _id: Id<"users">;
  name: string;
  username: string | null;
  avatarUrl: string | null;
};

export type Role = "admin" | "member";

/** A khata's member, from `khatas.get`. */
export type Member = UserSummary & { role: Role };

/** One row of `kharchas.list`. */
export type KharchaItem = {
  _id: Id<"kharchas">;
  name: string;
  amount: number;
  category: string;
  paymentMode: string;
  spentAt: number;
  updatedAt: number | null;
  paidBy: UserSummary;
  splitWith: Id<"users">[];
};

/** A simplified debt, from `balances.forKhata`. */
export type Debt = { from: UserSummary; to: UserSummary; amount: number };

/** What the settle-up sheet can be opened with, e.g. from a debt row. */
export type SettlePreset = { fromId: Id<"users">; toId: Id<"users">; amount: number };
