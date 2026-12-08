import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import AppShell from './AppShell';
import CardFace from '../components/CardFace';
import TxnList from '../components/TxnList';
import { api, catEmoji, periodLabel, usd, type Card, type Category, type Decision, type Meta, type Txn } from '../lib/api';
import { withViewTransition } from '../lib/motion';

export default function CardDetail() {
  const { id = '' } = useParams();
  const [card, setCard] = useState<Card | null>(null);
  const [txns, setTxns] = useState<Txn[]>([]);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [err, setErr] = useState('');
  const [swipe, setSwipe] = useState({ merchant: '', category: 'software' as Category, amount: '120' });
  const [result, setResult] = useState<{ d: Decision; cb: number } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = () => api.card(id).then((r) => { setCard(r.card); setTxns(r.transactions); }).catch((e) => setErr(e.message));
  useEffect(() => { load(); api.meta().then((m) => { setMeta(m); setSwipe((s) => ({ ...s, merchant: s.merchant || m.merchants[0].name, category: s.category })); }); }, [id]);

  const pickMerchant = (name: string) => {
    const m = meta?.merchants.find((x) => x.name === name);
    setSwipe((s) => ({ ...s, merchant: name, category: m ? m.category : s.category }));
  };
  const doSwipe = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setErr('');
    try {
      const r = await api.charge(id, { merchant: swipe.merchant, category: swipe.category, amountCents: Math.round(Number(swipe.amount) * 100) });
      setResult({ d: r.decision, cb: r.cashbackCents }); setCard(r.card); load();
    } catch (e2) { setErr((e2 as Error).message); } finally { setBusy(false); }
  };
  const toggleFreeze = async () => {
    if (!card) return;
    const { card: c } = await api.updateCard(card.id, { status: card.status === 'frozen' ? 'active' : 'frozen' });
    withViewTransition(() => setCard(c));
  };

  if (err && !card) return <AppShell title="Card not found" kicker="Cards"><p className="error" role="alert">{err}</p><Link className="btn btn--dark" to="/app/cards">Back to cards</Link></AppShell>;
  return (
    <AppShell title={card?.nickname ?? 'Loading…'} kicker="Cards · Detail & swipe simulator">
      {card && (
        <div className="detail">
          <div className="detail-left">
            <CardFace card={card} />
            <ul className="rules">
              <li><span className="mono">LIMIT</span>{usd(card.limitCents, 0)} {periodLabel[card.period]}</li>
              {card.period !== 'per_txn' && <li><span className="mono">USED</span>{usd(card.spentCents)} · {usd(Math.max(0, card.limitCents - card.spentCents))} left</li>}
              <li><span className="mono">MERCHANT</span>{card.merchantLock ?? 'Any merchant'}</li>
              <li><span className="mono">CATEGORIES</span>{card.categoryLocks.length ? card.categoryLocks.map((c) => `${catEmoji[c]} ${c}`).join(', ') : 'All categories'}</li>
            </ul>
            <button className={`btn ${card.status === 'frozen' ? 'btn--lime' : 'btn--ghost'}`} onClick={toggleFreeze} aria-pressed={card.status === 'frozen'}>
              {card.status === 'frozen' ? '☀ Unfreeze card' : '❄ Freeze card'}
            </button>
          </div>
          <div className="detail-right">
            <form className="panel panel--dark" onSubmit={doSwipe} aria-labelledby="sw-h">
              <h2 id="sw-h">Simulate a swipe</h2>
              <p className="small">Pick a merchant and amount; the spend rules decide in real time.</p>
              <label className="field"><span>Merchant</span>
                <input list="m-list" required value={swipe.merchant} onChange={(e) => pickMerchant(e.target.value)} />
                <datalist id="m-list">{meta?.merchants.map((m) => <option key={m.name} value={m.name} />)}</datalist>
              </label>
              <div className="row2">
                <label className="field"><span>Category</span>
                  <select value={swipe.category} onChange={(e) => setSwipe({ ...swipe, category: e.target.value as Category })}>
                    {meta?.categories.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </label>
                <label className="field"><span>Amount (USD)</span><input required inputMode="decimal" value={swipe.amount} onChange={(e) => setSwipe({ ...swipe, amount: e.target.value.replace(/[^0-9.]/g, '') })} /></label>
              </div>
              <button className="btn btn--lime magnetic" disabled={busy} type="submit">{busy ? 'Authorising…' : 'Swipe card ⟶'}</button>
              {err && <p className="error" role="alert">{err}</p>}
              {result && (
                <div className={`verdict ${result.d.approved ? 'verdict--ok' : 'verdict--no'}`} role="status" key={Date.now()}>
                  <strong>{result.d.approved ? 'Approved' : 'Declined'}</strong>
                  <span>{result.d.reason}{result.d.approved && result.cb ? ` +${usd(result.cb)} cashback.` : ''}</span>
                  {!result.d.approved && <span className="mono small">CODE {result.d.code}</span>}
                </div>
              )}
            </form>
            <section className="panel" aria-labelledby="ct-h">
              <h2 id="ct-h">This card's ledger</h2>
              <TxnList txns={txns.map((t) => ({ ...t }))} />
            </section>
          </div>
        </div>
      )}
    </AppShell>
  );
}
