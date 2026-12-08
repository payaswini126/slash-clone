import { beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { authorize, cashbackFor, type CardRules } from '../src/rules.js';

process.env.OBLIQUE_DB = ':memory:';
let app: import('express').Express;
beforeAll(async () => { app = (await import('../src/app.js')).default; });
const H = { 'x-workspace-id': 'test-workspace-1' };

const base: CardRules = { status: 'active', limitCents: 10_000, period: 'monthly', spentCents: 0, merchantLock: null, categoryLocks: [] };

describe('spend rules', () => {
  it('approves a normal charge', () => { expect(authorize(base, { merchant: 'X', category: 'software', amountCents: 500 }, 1e6).approved).toBe(true); });
  it('blocks frozen, merchant lock, category, per-txn, period and funds', () => {
    const c = { merchant: 'Shop', category: 'meals' as const, amountCents: 6000 };
    const code = (r: CardRules, avail = 1e6) => { const d = authorize(r, c, avail); return d.approved ? 'OK' : d.code; };
    expect(code({ ...base, status: 'frozen' })).toBe('FROZEN');
    expect(code({ ...base, merchantLock: 'Other' })).toBe('MERCHANT_LOCK');
    expect(code({ ...base, merchantLock: ' shop ' })).toBe('OK');
    expect(code({ ...base, categoryLocks: ['software'] })).toBe('CATEGORY_BLOCKED');
    expect(code({ ...base, period: 'per_txn', limitCents: 5000 })).toBe('OVER_TXN_LIMIT');
    expect(code({ ...base, spentCents: 5000 })).toBe('OVER_PERIOD_LIMIT');
    expect(code(base, 100)).toBe('INSUFFICIENT_FUNDS');
  });
  it('pays 2% on software, 1% elsewhere', () => {
    expect(cashbackFor('software', 10_000)).toBe(200);
    expect(cashbackFor('meals', 10_000)).toBe(100);
  });
});

describe('api', () => {
  it('health', async () => { const r = await request(app).get('/api/health'); expect(r.body.ok).toBe(true); });
  it('seeds a workspace with cards and a decline', async () => {
    const r = await request(app).get('/api/overview').set(H);
    expect(r.status).toBe(200); expect(r.body.cards).toBe(4); expect(r.body.declined).toBeGreaterThan(0);
  });
  it('creates a card, charges it and enforces the limit', async () => {
    const c = await request(app).post('/api/cards').set(H).send({ nickname: 'Design tools', holder: 'Payal', limitCents: 10_000, period: 'monthly', categoryLocks: ['software'] });
    expect(c.status).toBe(201);
    const id = c.body.card.id;
    const ok = await request(app).post(`/api/cards/${id}/charge`).set(H).send({ merchant: 'Notewise AI', category: 'software', amountCents: 8_000 });
    expect(ok.body.decision.approved).toBe(true); expect(ok.body.cashbackCents).toBe(160);
    const over = await request(app).post(`/api/cards/${id}/charge`).set(H).send({ merchant: 'Notewise AI', category: 'software', amountCents: 3_000 });
    expect(over.body.decision.code).toBe('OVER_PERIOD_LIMIT');
    const blocked = await request(app).post(`/api/cards/${id}/charge`).set(H).send({ merchant: 'Dumpling Dept.', category: 'meals', amountCents: 100 });
    expect(blocked.body.decision.code).toBe('CATEGORY_BLOCKED');
    const fr = await request(app).patch(`/api/cards/${id}`).set(H).send({ status: 'frozen' });
    expect(fr.body.card.status).toBe('frozen');
  });
  it('moves money to treasury and validates', async () => {
    const r = await request(app).post('/api/treasury/move').set(H).send({ direction: 'to_treasury', amountCents: 10_000_00 });
    expect(r.status).toBe(200); expect(r.body.projectedYieldCents).toBeGreaterThan(0);
    const bad = await request(app).post('/api/treasury/move').set(H).send({ direction: 'to_checking', amountCents: 9_999_999_99 });
    expect(bad.status).toBe(422);
  });
  it('rejects bad input and unknown routes', async () => {
    expect((await request(app).post('/api/cards').set(H).send({ nickname: 'x' })).status).toBe(400);
    expect((await request(app).get('/api/nope')).status).toBe(404);
    expect((await request(app).get('/api/cards').set({ 'x-workspace-id': 'bad id!' })).status).toBe(400);
  });
});

describe('wsync across instances', () => {
  it('stale tag triggers envelope restore', async () => {
    const W = { 'x-workspace-id': 'sync-ws-0001' };
    const first = await request(app).post('/api/__run').set(W).send({ method: 'GET', url: '/api/cards', tag: null, snap: null });
    expect(first.body.status).toBe(200); expect(first.body.tag).toBeTruthy();
    const snap = first.body.snap; const tag = first.body.tag;
    // Wipe this "instance" and check that the snapshot restores it.
    await request(app).post('/api/reset').set(W);
    const stale = await request(app).get('/api/cards').set({ ...W, 'x-ws-tag': 'other-tag' });
    expect(stale.headers['x-ws-stale']).toBe('1');
    const run = await request(app).post('/api/__run').set(W).send({ method: 'GET', url: '/api/cards', tag: 'restored-tag', snap });
    expect(JSON.parse(run.body.body).cards.length).toBe(snap.cards.length); expect(tag).toBeTruthy();
  });
});
