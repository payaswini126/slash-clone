/** Pure spend-rule engine: decides whether a card swipe is approved. Amounts are integer cents. */
export type Period = 'per_txn' | 'monthly' | 'lifetime';
export const CATEGORIES = ['software', 'advertising', 'travel', 'meals', 'office', 'logistics', 'utilities'] as const;
export type Category = (typeof CATEGORIES)[number];

export interface CardRules {
  status: 'active' | 'frozen';
  limitCents: number;
  period: Period;
  spentCents: number; // spent in the current period (monthly) or ever (lifetime)
  merchantLock: string | null;
  categoryLocks: Category[]; // empty = every category allowed
}

export interface Charge { merchant: string; category: Category; amountCents: number }

export type DeclineCode = 'FROZEN' | 'MERCHANT_LOCK' | 'CATEGORY_BLOCKED' | 'OVER_TXN_LIMIT' | 'OVER_PERIOD_LIMIT' | 'INSUFFICIENT_FUNDS' | 'INVALID_AMOUNT';
export type Decision = { approved: true; reason: string } | { approved: false; code: DeclineCode; reason: string };

const norm = (s: string) => s.trim().toLowerCase();
export const money = (c: number) => `$${(c / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function authorize(card: CardRules, charge: Charge, availableCents: number): Decision {
  if (!Number.isInteger(charge.amountCents) || charge.amountCents <= 0) return { approved: false, code: 'INVALID_AMOUNT', reason: 'Amount must be a positive number of cents.' };
  if (card.status === 'frozen') return { approved: false, code: 'FROZEN', reason: 'Card is frozen.' };
  if (card.merchantLock && norm(card.merchantLock) !== norm(charge.merchant)) {
    return { approved: false, code: 'MERCHANT_LOCK', reason: `Card only works at ${card.merchantLock}.` };
  }
  if (card.categoryLocks.length && !card.categoryLocks.includes(charge.category)) {
    return { approved: false, code: 'CATEGORY_BLOCKED', reason: `Category "${charge.category}" is not allowed on this card.` };
  }
  if (card.period === 'per_txn' && charge.amountCents > card.limitCents) {
    return { approved: false, code: 'OVER_TXN_LIMIT', reason: `Over the ${money(card.limitCents)} per-transaction limit.` };
  }
  if (card.period !== 'per_txn' && card.spentCents + charge.amountCents > card.limitCents) {
    const left = Math.max(0, card.limitCents - card.spentCents);
    return { approved: false, code: 'OVER_PERIOD_LIMIT', reason: `Only ${money(left)} left of the ${card.period} limit.` };
  }
  if (charge.amountCents > availableCents) return { approved: false, code: 'INSUFFICIENT_FUNDS', reason: 'Not enough money in the operating account.' };
  return { approved: true, reason: 'All spend rules passed.' };
}

/** Illustrative cashback: 2% on software and advertising, 1% elsewhere (rounded down to the cent). */
export function cashbackFor(category: Category, amountCents: number): number {
  const rate = category === 'software' || category === 'advertising' ? 0.02 : 0.01;
  return Math.floor(amountCents * rate);
}

/** Illustrative treasury yield (synthetic APY, not a real offer). */
export const TREASURY_APY = 0.041;
export function projectedYearlyYield(treasuryCents: number): number {
  return Math.round(treasuryCents * TREASURY_APY);
}
