import { syncFetch } from './wsync';

export type Category = 'software' | 'advertising' | 'travel' | 'meals' | 'office' | 'logistics' | 'utilities';
export type Period = 'per_txn' | 'monthly' | 'lifetime';
export interface Card {
  id: string; nickname: string; holder: string; last4: string; color: string; limitCents: number; period: Period;
  spentCents: number; merchantLock: string | null; categoryLocks: Category[]; status: 'active' | 'frozen'; createdAt: number;
}
export interface Txn {
  id: string; card_id: string | null; kind: 'card' | 'transfer'; merchant: string; category: Category | null; amount_cents: number;
  status: 'approved' | 'declined'; reason: string; cashback_cents: number; created_at: number; card_nickname?: string; card_last4?: string;
}
export interface Overview {
  company: string; checkingCents: number; treasuryCents: number; cashbackCents: number; treasuryApy: number; projectedYieldCents: number;
  spendByCategory: { category: Category; total: number }[]; approved: number; declined: number; cards: number; activeCards: number;
}
export interface Meta { categories: Category[]; merchants: { name: string; category: Category }[]; colors: string[]; treasuryApy: number }
export type Decision = { approved: true; reason: string } | { approved: false; code: string; reason: string };

function workspaceId(): string {
  const KEY = 'oblique-workspace';
  let id = localStorage.getItem(KEY);
  if (!id) { id = crypto.randomUUID(); localStorage.setItem(KEY, id); }
  return id;
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await syncFetch(`/api${path}`, {
    ...init,
    headers: { 'content-type': 'application/json', 'x-workspace-id': workspaceId(), ...(init.headers || {}) },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.issues?.join(', ') || body.error || `Request failed (${res.status})`);
  return body as T;
}

export const api = {
  meta: () => call<Meta>('/meta'),
  overview: () => call<Overview>('/overview'),
  cards: () => call<{ cards: Card[] }>('/cards'),
  card: (id: string) => call<{ card: Card; transactions: Txn[] }>(`/cards/${id}`),
  createCard: (b: Partial<Card>) => call<{ card: Card }>('/cards', { method: 'POST', body: JSON.stringify(b) }),
  updateCard: (id: string, b: { status?: Card['status']; limitCents?: number }) => call<{ card: Card }>(`/cards/${id}`, { method: 'PATCH', body: JSON.stringify(b) }),
  charge: (id: string, b: { merchant: string; category: Category; amountCents: number }) =>
    call<{ decision: Decision; cashbackCents: number; card: Card }>(`/cards/${id}/charge`, { method: 'POST', body: JSON.stringify(b) }),
  transactions: (status?: string) => call<{ transactions: Txn[] }>(`/transactions${status ? `?status=${status}` : ''}`),
  move: (direction: 'to_treasury' | 'to_checking', amountCents: number) =>
    call<{ checkingCents: number; treasuryCents: number; projectedYieldCents: number }>('/treasury/move', { method: 'POST', body: JSON.stringify({ direction, amountCents }) }),
  reset: () => call<{ ok: boolean }>('/reset', { method: 'POST' }),
};

export const usd = (cents: number, digits = 2) =>
  (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: digits, maximumFractionDigits: digits });
export const periodLabel: Record<Period, string> = { per_txn: 'per purchase', monthly: 'per month', lifetime: 'total' };
export const catEmoji: Record<Category, string> = { software: '💾', advertising: '📣', travel: '✈️', meals: '🥟', office: '📎', logistics: '📦', utilities: '⚡' };
