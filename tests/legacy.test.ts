import { expect, test } from "bun:test";
import {
  isLegacy,
  toCategory,
  toInviteStatus,
  toNotificationType,
  toPaymentMode,
  toRole,
  toSettleMode,
  toTime,
  toUsername,
} from "../convex/lib/legacy";

test("spots Supabase-shaped rows by their uuid", () => {
  expect(isLegacy({ id: "ed5145fe", kharcha_id: "x" })).toBe(true);
  expect(isLegacy({ kharchaId: "abc" })).toBe(false);
});

test("maps old values onto the current enums", () => {
  expect(toCategory("FOOD")).toBe("food");
  expect(toCategory("petrol")).toBe("others");
  expect(toPaymentMode(null)).toBe("cash");
  expect(toPaymentMode("online")).toBe("online");
  expect(toSettleMode("online")).toBe("upi");
  expect(toSettleMode("bank_transfer")).toBe("bank_transfer");
  expect(toRole("user")).toBe("member");
  expect(toRole("admin")).toBe("admin");
  expect(toInviteStatus("rejected")).toBe("declined");
  expect(toInviteStatus(null)).toBe("pending");
  expect(toNotificationType("khata_invite")).toBe("invite");
  expect(toNotificationType(null)).toBe("kharcha");
});

test("keeps only usernames that fit today's rule", () => {
  expect(toUsername("@Ana.R")).toBe("ana.r");
  expect(toUsername("Ben Das!")).toBeUndefined();
});

test("parses Supabase timestamps, falling back when absent", () => {
  expect(toTime("2026-01-18T05:46:02.71699+00:00", 0)).toBe(Date.UTC(2026, 0, 18, 5, 46, 2, 716));
  expect(toTime(null, 42)).toBe(42);
  expect(toTime("not a date", 42)).toBe(42);
});
