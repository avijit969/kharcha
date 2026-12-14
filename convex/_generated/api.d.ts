/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as admin from "../admin.js";
import type * as auth from "../auth.js";
import type * as balances from "../balances.js";
import type * as files from "../files.js";
import type * as invites from "../invites.js";
import type * as kharchas from "../kharchas.js";
import type * as khatas from "../khatas.js";
import type * as legacy from "../legacy.js";
import type * as lib_auth from "../lib/auth.js";
import type * as lib_dates from "../lib/dates.js";
import type * as lib_legacy from "../lib/legacy.js";
import type * as lib_limits from "../lib/limits.js";
import type * as lib_members from "../lib/members.js";
import type * as lib_money from "../lib/money.js";
import type * as lib_notify from "../lib/notify.js";
import type * as lib_settlement from "../lib/settlement.js";
import type * as lib_users from "../lib/users.js";
import type * as lib_validators from "../lib/validators.js";
import type * as notifications from "../notifications.js";
import type * as push from "../push.js";
import type * as settlements from "../settlements.js";
import type * as stats from "../stats.js";
import type * as users from "../users.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  admin: typeof admin;
  auth: typeof auth;
  balances: typeof balances;
  files: typeof files;
  invites: typeof invites;
  kharchas: typeof kharchas;
  khatas: typeof khatas;
  legacy: typeof legacy;
  "lib/auth": typeof lib_auth;
  "lib/dates": typeof lib_dates;
  "lib/legacy": typeof lib_legacy;
  "lib/limits": typeof lib_limits;
  "lib/members": typeof lib_members;
  "lib/money": typeof lib_money;
  "lib/notify": typeof lib_notify;
  "lib/settlement": typeof lib_settlement;
  "lib/users": typeof lib_users;
  "lib/validators": typeof lib_validators;
  notifications: typeof notifications;
  push: typeof push;
  settlements: typeof settlements;
  stats: typeof stats;
  users: typeof users;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  auth: import("@convex-dev/auth/_generated/component.js").ComponentApi<"auth">;
  authPassword: import("@convex-dev/auth/components/password/_generated/component.js").ComponentApi<"authPassword">;
  authUsername: import("@convex-dev/auth/components/username/_generated/component.js").ComponentApi<"authUsername">;
};
