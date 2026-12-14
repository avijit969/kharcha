import { describe, expect, test } from "bun:test";

import { computeBalances } from "../convex/lib/settlement";

const memberIds = ["alex", "sam", "lee"];
const kharchas = [{ paidBy: "alex", amount: 120 }];
const splits = memberIds.map((userId) => ({ userId, amount: 40 }));

describe("khata balances", () => {
  test("calculates balances and debts from recorded splits", () => {
    const result = computeBalances({ memberIds, kharchas, splits, settlements: [] });

    expect(result.totalSpent).toBe(120);
    expect(result.balances.map(({ userId, net }) => ({ userId, net }))).toEqual([
      { userId: "alex", net: 80 },
      { userId: "sam", net: -40 },
      { userId: "lee", net: -40 },
    ]);
    expect(result.debts).toEqual([
      { from: "sam", to: "alex", amount: 40 },
      { from: "lee", to: "alex", amount: 40 },
    ]);
  });

  test("reduces a debt after a partial payment", () => {
    const result = computeBalances({
      memberIds,
      kharchas,
      splits,
      settlements: [{ payerId: "sam", payeeId: "alex", amount: 15 }],
    });

    expect(result.debts).toEqual([
      { from: "lee", to: "alex", amount: 40 },
      { from: "sam", to: "alex", amount: 25 },
    ]);
  });

  test("settles to zero when everyone has paid back", () => {
    const result = computeBalances({
      memberIds,
      kharchas,
      splits,
      settlements: [
        { payerId: "sam", payeeId: "alex", amount: 40 },
        { payerId: "lee", payeeId: "alex", amount: 40 },
      ],
    });

    expect(result.debts).toEqual([]);
    expect(result.balances.every(({ net }) => net === 0)).toBe(true);
  });

  test("keeps paise exact for a three-way split of 100", () => {
    const result = computeBalances({
      memberIds,
      kharchas: [{ paidBy: "alex", amount: 100 }],
      splits: [
        { userId: "alex", amount: 33.34 },
        { userId: "sam", amount: 33.33 },
        { userId: "lee", amount: 33.33 },
      ],
      settlements: [],
    });

    expect(result.debts).toEqual([
      { from: "sam", to: "alex", amount: 33.33 },
      { from: "lee", to: "alex", amount: 33.33 },
    ]);
  });
});
