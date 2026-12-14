import { describe, expect, test } from "bun:test";
import { calculateSettlements } from "../helpers/settlement";

const members = [{ id: "alex" }, { id: "sam" }, { id: "lee" }];
const expenses = [{ id: "expense", created_by: "alex", amount: 120 }];
const timestamp = "2026-01-01T00:00:00Z";
const splits = members.map(({ id }) => ({
  id: `split-${id}`,
  kharcha_id: "expense",
  user_id: id,
  amount: 40,
  created_at: timestamp,
}));

describe("expense settlements", () => {
  test("calculates balances and debts from recorded splits", () => {
    const result = calculateSettlements(members, expenses, splits, []);

    expect(result.totalSpent).toBe(120);
    expect(result.userBalances).toEqual([
      { userId: "alex", balance: 80 },
      { userId: "sam", balance: -40 },
      { userId: "lee", balance: -40 },
    ]);
    expect(result.simplifiedDebts).toEqual([
      { from: "sam", to: "alex", amount: 40 },
      { from: "lee", to: "alex", amount: 40 },
    ]);
  });

  test("reduces a debt after a partial payment", () => {
    const payment = {
      id: "payment",
      amount: 15,
      khata_id: "group",
      payer_id: "sam",
      payee_id: "alex",
      created_at: timestamp,
      transaction_date: timestamp,
      description: null,
      payment_mode: "cash",
    };

    const result = calculateSettlements(members, expenses, splits, [payment]);

    expect(result.totalSpent).toBe(120);
    expect(result.simplifiedDebts).toEqual([
      { from: "lee", to: "alex", amount: 40 },
      { from: "sam", to: "alex", amount: 25 },
    ]);
  });
});
