import express, { type NextFunction, type Request, type Response } from 'express';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { ensureWorkspace, getDb } from './db.js';
import { createSync, type SyncDb } from './wsync.js';
import { MERCHANTS } from './seed.js';
import { authorize, cashbackFor, CATEGORIES, projectedYearlyYield, TREASURY_APY, type Category, type Period } from './rules.js';

type CardRow = { id: string; nickname: string; holder: string; last4: string; color: string; limit_cents: number; period: Period;
  spent_cents: number; merchant_lock: string | null; category_locks: string; status: 'active' | 'frozen'; created_at: number };
type WsRow = { id: string; company: string; checking_cents: number; treasury_cents: number; cashback_cents: number };

const COLORS = ['lime', 'lilac', 'coral', 'yellow', 'mint', 'sky', 'pink'] as const;
const MAX_CARDS = 24;

const toCard = (r: CardRow) => ({
  id: r.id, nickname: r.nickname, holder: r.holder, last4: r.last4, color: r.color, limitCents: r.limit_cents, period: r.period,
  spentCents: r.spent_cents, merchantLock: r.merchant_lock, categoryLocks: r.category_locks ? r.category_locks.split(',') as Category[] : [],
  status: r.status, createdAt: r.created_at,
});

const app = express();
app.disable('x-powered-by');
const wsIdOf = (req: Request) => String(req.header('x-workspace-id') || 'public-demo');
// Keeps each visitor's workspace consistent across serverless instances (each has its own /tmp DB; see wsync.ts).
app.use(createSync({
  db: () => getDb() as unknown as SyncDb,
  tables: [{ name: 'workspaces', where: 'id = ?' }, { name: 'cards', where: 'workspace_id = ?' }, { name: 'transactions', where: 'workspace_id = ?' }],
  wsOf: (req) => (/^[a-zA-Z0-9-]{6,64}$/.test(wsIdOf(req)) ? wsIdOf(req) : 'invalid'),
}).middleware);
app.use(express.json({ limit: '32kb' }));

app.get('/api/health', (_req, res) => { res.json({ ok: true, service: 'oblique-api', time: new Date().toISOString() }); });
app.get('/api/meta', (_req, res) => { res.json({ categories: CATEGORIES, merchants: MERCHANTS, colors: COLORS, treasuryApy: TREASURY_APY }); });

/** Demo workspace id comes from the x-workspace-id header (a browser-generated UUID). */
function ws(req: Request, res: Response, next: NextFunction) {
  const id = wsIdOf(req);
  if (!/^[a-zA-Z0-9-]{6,64}$/.test(id)) { res.status(400).json({ error: 'Invalid workspace id' }); return; }
  ensureWorkspace(id);
  res.locals.ws = id;
  next();
}
const wsOf = (res: Response) => res.locals.ws as string;
const getWs = (id: string) => getDb().prepare('SELECT * FROM workspaces WHERE id = ?').get(id) as WsRow;
const getCard = (wsId: string, id: string) => getDb().prepare('SELECT * FROM cards WHERE workspace_id = ? AND id = ?').get(wsId, id) as CardRow | undefined;

app.get('/api/overview', ws, (_req, res) => {
  const d = getDb(); const id = wsOf(res); const w = getWs(id);
  const byCat = d.prepare(`SELECT category, SUM(amount_cents) AS total FROM transactions WHERE workspace_id = ? AND kind = 'card' AND status = 'approved' GROUP BY category ORDER BY total DESC`).all(id) as { category: string; total: number }[];
  const counts = d.prepare(`SELECT SUM(status = 'approved') AS approved, SUM(status = 'declined') AS declined FROM transactions WHERE workspace_id = ? AND kind = 'card'`).get(id) as { approved: number | null; declined: number | null };
  const cards = d.prepare(`SELECT COUNT(*) AS n, SUM(status = 'active') AS active FROM cards WHERE workspace_id = ?`).get(id) as { n: number; active: number | null };
  res.json({
    company: w.company, checkingCents: w.checking_cents, treasuryCents: w.treasury_cents, cashbackCents: w.cashback_cents,
    treasuryApy: TREASURY_APY, projectedYieldCents: projectedYearlyYield(w.treasury_cents),
    spendByCategory: byCat, approved: counts.approved ?? 0, declined: counts.declined ?? 0, cards: cards.n, activeCards: cards.active ?? 0,
  });
});

app.get('/api/cards', ws, (_req, res) => {
  const rows = getDb().prepare('SELECT * FROM cards WHERE workspace_id = ? ORDER BY created_at DESC').all(wsOf(res)) as CardRow[];
  res.json({ cards: rows.map(toCard) });
});

app.get('/api/cards/:id', ws, (req, res) => {
  const c = getCard(wsOf(res), req.params.id);
  if (!c) { res.status(404).json({ error: 'Card not found' }); return; }
  const txns = getDb().prepare('SELECT * FROM transactions WHERE workspace_id = ? AND card_id = ? ORDER BY created_at DESC LIMIT 50').all(wsOf(res), c.id);
  res.json({ card: toCard(c), transactions: txns });
});

const NewCard = z.object({
  nickname: z.string().trim().min(2).max(40), holder: z.string().trim().min(2).max(40),
  limitCents: z.number().int().min(100).max(100_000_000), period: z.enum(['per_txn', 'monthly', 'lifetime']),
  merchantLock: z.string().trim().max(60).nullable().optional(), categoryLocks: z.array(z.enum(CATEGORIES)).max(CATEGORIES.length).default([]),
  color: z.enum(COLORS).default('lime'),
});

app.post('/api/cards', ws, (req, res) => {
  const p = NewCard.safeParse(req.body);
  if (!p.success) { res.status(400).json({ error: 'Invalid card', issues: p.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`) }); return; }
  const d = getDb(); const id = wsOf(res);
  const n = (d.prepare('SELECT COUNT(*) AS n FROM cards WHERE workspace_id = ?').get(id) as { n: number }).n;
  if (n >= MAX_CARDS) { res.status(409).json({ error: `Demo limit of ${MAX_CARDS} cards reached` }); return; }
  const cid = randomUUID(); const last4 = String(Math.floor(1000 + Math.random() * 9000));
  d.prepare(`INSERT INTO cards (id, workspace_id, nickname, holder, last4, color, limit_cents, period, spent_cents, merchant_lock, category_locks, status, created_at)
    VALUES (?,?,?,?,?,?,?,?,0,?,?,'active',?)`).run(cid, id, p.data.nickname, p.data.holder, last4, p.data.color, p.data.limitCents, p.data.period,
    p.data.merchantLock || null, [...new Set(p.data.categoryLocks)].join(','), Date.now());
  res.status(201).json({ card: toCard(getCard(id, cid)!) });
});

const PatchCard = z.object({ status: z.enum(['active', 'frozen']).optional(), limitCents: z.number().int().min(100).max(100_000_000).optional() });
app.patch('/api/cards/:id', ws, (req, res) => {
  const p = PatchCard.safeParse(req.body);
  if (!p.success) { res.status(400).json({ error: 'Invalid update' }); return; }
  const c = getCard(wsOf(res), req.params.id);
  if (!c) { res.status(404).json({ error: 'Card not found' }); return; }
  getDb().prepare('UPDATE cards SET status = ?, limit_cents = ? WHERE id = ?').run(p.data.status ?? c.status, p.data.limitCents ?? c.limit_cents, c.id);
  res.json({ card: toCard(getCard(wsOf(res), c.id)!) });
});

const ChargeBody = z.object({ merchant: z.string().trim().min(2).max(60), category: z.enum(CATEGORIES), amountCents: z.number().int().min(1).max(100_000_000) });
/** Simulate a card swipe: run the spend rules, then post an approved or declined transaction. */
app.post('/api/cards/:id/charge', ws, (req, res) => {
  const p = ChargeBody.safeParse(req.body);
  if (!p.success) { res.status(400).json({ error: 'Invalid charge', issues: p.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`) }); return; }
  const d = getDb(); const id = wsOf(res); const c = getCard(id, req.params.id);
  if (!c) { res.status(404).json({ error: 'Card not found' }); return; }
  const w = getWs(id); const card = toCard(c);
  const decision = authorize(card, p.data, w.checking_cents);
  const cb = decision.approved ? cashbackFor(p.data.category, p.data.amountCents) : 0;
  const txId = randomUUID();
  d.exec('BEGIN');
  try {
    if (decision.approved) {
      d.prepare('UPDATE workspaces SET checking_cents = checking_cents - ?, cashback_cents = cashback_cents + ? WHERE id = ?').run(p.data.amountCents, cb, id);
      if (card.period !== 'per_txn') d.prepare('UPDATE cards SET spent_cents = spent_cents + ? WHERE id = ?').run(p.data.amountCents, c.id);
    }
    d.prepare(`INSERT INTO transactions (id, workspace_id, card_id, kind, merchant, category, amount_cents, status, reason, cashback_cents, created_at)
      VALUES (?,?,?,'card',?,?,?,?,?,?,?)`).run(txId, id, c.id, p.data.merchant, p.data.category, p.data.amountCents,
      decision.approved ? 'approved' : 'declined', decision.reason, cb, Date.now());
    d.exec('COMMIT');
  } catch (e) { d.exec('ROLLBACK'); throw e; }
  res.status(decision.approved ? 201 : 200).json({ decision, cashbackCents: cb, transactionId: txId, card: toCard(getCard(id, c.id)!) });
});

app.get('/api/transactions', ws, (req, res) => {
  const status = req.query.status === 'approved' || req.query.status === 'declined' ? String(req.query.status) : null;
  const rows = getDb().prepare(`SELECT t.*, c.nickname AS card_nickname, c.last4 AS card_last4 FROM transactions t LEFT JOIN cards c ON c.id = t.card_id
    WHERE t.workspace_id = ? ${status ? 'AND t.status = ?' : ''} ORDER BY t.created_at DESC LIMIT 100`).all(...(status ? [wsOf(res), status] : [wsOf(res)]));
  res.json({ transactions: rows });
});

const Move = z.object({ direction: z.enum(['to_treasury', 'to_checking']), amountCents: z.number().int().min(100).max(1_000_000_000) });
app.post('/api/treasury/move', ws, (req, res) => {
  const p = Move.safeParse(req.body);
  if (!p.success) { res.status(400).json({ error: 'Invalid transfer' }); return; }
  const d = getDb(); const id = wsOf(res); const w = getWs(id);
  const from = p.data.direction === 'to_treasury' ? w.checking_cents : w.treasury_cents;
  if (p.data.amountCents > from) { res.status(422).json({ error: 'Not enough balance to move' }); return; }
  const sign = p.data.direction === 'to_treasury' ? 1 : -1;
  d.prepare('UPDATE workspaces SET checking_cents = checking_cents - ?, treasury_cents = treasury_cents + ? WHERE id = ?').run(sign * p.data.amountCents, sign * p.data.amountCents, id);
  d.prepare(`INSERT INTO transactions (id, workspace_id, card_id, kind, merchant, category, amount_cents, status, reason, cashback_cents, created_at)
    VALUES (?,?,NULL,'transfer',?,NULL,?,'approved',?,0,?)`).run(randomUUID(), id, p.data.direction === 'to_treasury' ? 'Sweep to Treasury' : 'Treasury to Operating',
    p.data.amountCents, 'Internal transfer', Date.now());
  const n = getWs(id);
  res.json({ checkingCents: n.checking_cents, treasuryCents: n.treasury_cents, projectedYieldCents: projectedYearlyYield(n.treasury_cents) });
});

app.post('/api/reset', ws, (_req, res) => {
  const d = getDb(); const id = wsOf(res);
  for (const t of ['transactions', 'cards']) d.prepare(`DELETE FROM ${t} WHERE workspace_id = ?`).run(id);
  d.prepare('DELETE FROM workspaces WHERE id = ?').run(id);
  ensureWorkspace(id);
  res.json({ ok: true });
});

app.use('/api', (_req, res) => { res.status(404).json({ error: 'Not found' }); });
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err);
  res.status(500).json({ error: 'Internal error' });
});

export default app;
