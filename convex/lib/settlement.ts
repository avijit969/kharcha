/**
 * Balance computation and debt simplification for a khata.
 *
 * Pure functions with no Convex dependencies, so they can be unit tested.
 * Ported from the Supabase-era helpers/settlement.ts.
 */

export type LedgerKharcha<Id extends string> = { paidBy: Id; amount: number };
export type LedgerSplit<Id extends string> = { userId: Id; amount: number };
export type LedgerSettlement<Id extends string> = {
  payerId: Id;
  payeeId: Id;
  amount: number;
};

export type MemberBalance<Id extends string> = {
  userId: Id;
  /** Total of the kharchas this user paid for. */
  paid: number;
  /** Total of this user's split shares. */
  share: number;
  /** Total this user paid back to others in settlements. */
  settledOut: number;
  /** Total this user received from others in settlements. */
  settledIn: number;
  /** paid - share + settledOut - settledIn. > 0 means others owe them. */
  net: number;
};

export type SimplifiedDebt<Id extends string> = {
  from: Id;
  to: Id;
  amount: number;
};

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Compute every participant's balance and a simplified list of debts.
 *
 * `memberIds` are always included in the result (with zeros when they have no
 * activity). Any other user that appears in the ledger (e.g. a former member)
 * is included too, so the debts stay consistent.
 */
export function computeBalances<Id extends string>(input: {
  memberIds: Id[];
  kharchas: LedgerKharcha<Id>[];
  splits: LedgerSplit<Id>[];
  settlements: LedgerSettlement<Id>[];
}): {
  totalSpent: number;
  balances: MemberBalance<Id>[];
  debts: SimplifiedDebt<Id>[];
} {
  const byUser = new Map<Id, MemberBalance<Id>>();
  const entry = (userId: Id): MemberBalance<Id> => {
    let b = byUser.get(userId);
    if (b === undefined) {
      b = { userId, paid: 0, share: 0, settledOut: 0, settledIn: 0, net: 0 };
      byUser.set(userId, b);
    }
    return b;
  };
  for (const id of input.memberIds) entry(id);

  let totalSpent = 0;
  // 1. Kharchas: the payer gets credit, each split participant takes a debt.
  for (const k of input.kharchas) {
    totalSpent += k.amount;
    entry(k.paidBy).paid += k.amount;
  }
  for (const s of input.splits) {
    entry(s.userId).share += s.amount;
  }
  // 2. Settlements: paying back raises the payer's balance, receiving lowers
  // the payee's.
  for (const s of input.settlements) {
    entry(s.payerId).settledOut += s.amount;
    entry(s.payeeId).settledIn += s.amount;
  }

  const balances = [...byUser.values()].map((b) => ({
    userId: b.userId,
    paid: round2(b.paid),
    share: round2(b.share),
    settledOut: round2(b.settledOut),
    settledIn: round2(b.settledIn),
    net: round2(b.paid - b.share + b.settledOut - b.settledIn),
  }));

  return {
    totalSpent: round2(totalSpent),
    balances,
    debts: simplifyDebts(
      balances.map(({ userId, net }) => ({ userId, net })),
    ),
  };
}

/**
 * Greedy debt simplification: match the largest debtor with the largest
 * creditor until everything is settled. Amounts are rounded to 2 decimals and
 * anything below 0.01 is ignored.
 */
export function simplifyDebts<Id extends string>(
  balances: { userId: Id; net: number }[],
): SimplifiedDebt<Id>[] {
  // Work in integer paise to avoid floating point drift.
  const debtors: { id: Id; paise: number }[] = [];
  const creditors: { id: Id; paise: number }[] = [];
  for (const { userId, net } of balances) {
    const paise = Math.round(net * 100);
    if (paise < 0) debtors.push({ id: userId, paise: -paise });
    if (paise > 0) creditors.push({ id: userId, paise });
  }
  debtors.sort((a, b) => b.paise - a.paise);
  creditors.sort((a, b) => b.paise - a.paise);

  const debts: SimplifiedDebt<Id>[] = [];
  let i = 0;
  let j = 0;
  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];
    const paise = Math.min(debtor.paise, creditor.paise);
    if (paise > 0) {
      debts.push({ from: debtor.id, to: creditor.id, amount: paise / 100 });
    }
    debtor.paise -= paise;
    creditor.paise -= paise;
    if (debtor.paise <= 0) i++;
    if (creditor.paise <= 0) j++;
  }
  return debts;
}
