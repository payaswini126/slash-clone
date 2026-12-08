import type { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { authorize, cashbackFor, type Category, type Period } from './rules.js';

export const MERCHANTS: { name: string; category: Category }[] = [
  { name: 'CloudForge Hosting', category: 'software' },
  { name: 'Pixelpost Ads', category: 'advertising' },
  { name: 'Jetwise Airlines', category: 'travel' },
  { name: 'Dumpling Dept.', category: 'meals' },
  { name: 'Deskly Supplies', category: 'office' },
  { name: 'Parcel Pigeon', category: 'logistics' },
  { name: 'GridSpark Energy', category: 'utilities' },
  { name: 'Notewise AI', category: 'software' },
];

type SeedCard = { nickname: string; holder: string; color: string; limit: number; period: Period; merchant?: string; cats?: Category[]; status?: 'active' | 'frozen' };
const CARDS: SeedCard[] = [
  { nickname: 'Cloud bills', holder: 'Ops team', color: 'lime', limit: 4_000_00, period: 'monthly', merchant: 'CloudForge Hosting' },
  { nickname: 'Growth ads', holder: 'Maya R.', color: 'lilac', limit: 12_000_00, period: 'monthly', cats: ['advertising'] },
  { nickname: 'Team travel', holder: 'Dev K.', color: 'coral', limit: 1_500_00, period: 'per_txn', cats: ['travel', 'meals'] },
  { nickname: 'Office restock', holder: 'Sam P.', color: 'yellow', limit: 800_00, period: 'lifetime', cats: ['office'], status: 'frozen' },
];

const HISTORY: [number, number, number][] = [ // card index, merchant index, amount cents
  [0, 0, 1_240_50], [1, 1, 3_800_00], [2, 2, 640_20], [2, 3, 86_40], [1, 1, 2_150_00],
  [0, 0, 980_00], [2, 2, 1_890_00], [3, 4, 212_75], [0, 7, 49_00], [2, 3, 132_10],
];

export function seedWorkspace(db: DatabaseSync, id: string): void {
  const now = Date.now();
  db.exec('BEGIN');
  try {
    db.prepare('INSERT INTO workspaces (id, company, checking_cents, treasury_cents, cashback_cents, created_at) VALUES (?,?,?,?,0,?)')
      .run(id, 'Kettle & Kite Labs', 186_420_00, 420_000_00, now);
    const ids: string[] = [];
    CARDS.forEach((c, i) => {
      const cid = randomUUID();
      ids.push(cid);
      db.prepare(`INSERT INTO cards (id, workspace_id, nickname, holder, last4, color, limit_cents, period, spent_cents, merchant_lock, category_locks, status, created_at)
        VALUES (?,?,?,?,?,?,?,?,0,?,?,?,?)`).run(cid, id, c.nickname, c.holder, String(4021 + i * 1117).slice(-4), c.color, c.limit, c.period,
        c.merchant ?? null, (c.cats ?? []).join(','), 'active', now - (40 - i) * 86_400_000);
    });
    let checking = 186_420_00; let cashback = 0;
    HISTORY.forEach(([ci, mi, amt], k) => {
      const c = CARDS[ci]; const m = MERCHANTS[mi];
      const spent = (db.prepare('SELECT spent_cents FROM cards WHERE id = ?').get(ids[ci]) as { spent_cents: number }).spent_cents;
      const d = authorize({ status: 'active', limitCents: c.limit, period: c.period, spentCents: spent, merchantLock: c.merchant ?? null, categoryLocks: c.cats ?? [] },
        { merchant: m.name, category: m.category, amountCents: amt }, checking);
      const cb = d.approved ? cashbackFor(m.category, amt) : 0;
      if (d.approved) {
        checking -= amt; cashback += cb;
        if (c.period !== 'per_txn') db.prepare('UPDATE cards SET spent_cents = spent_cents + ? WHERE id = ?').run(amt, ids[ci]);
      }
      db.prepare(`INSERT INTO transactions (id, workspace_id, card_id, kind, merchant, category, amount_cents, status, reason, cashback_cents, created_at)
        VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(randomUUID(), id, ids[ci], 'card', m.name, m.category, amt, d.approved ? 'approved' : 'declined', d.reason, cb,
        now - (HISTORY.length - k) * 7_200_000);
    });
    CARDS.forEach((c, i) => { if (c.status) db.prepare('UPDATE cards SET status = ? WHERE id = ?').run(c.status, ids[i]); });
    db.prepare('UPDATE workspaces SET checking_cents = ?, cashback_cents = ? WHERE id = ?').run(checking, cashback, id);
    db.exec('COMMIT');
  } catch (e) { db.exec('ROLLBACK'); throw e; }
}
