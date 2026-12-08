import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AppShell from './AppShell';
import { api, catEmoji, usd, type Overview as O, type Txn } from '../lib/api';
import { useCountUp, useReveal } from '../lib/motion';
import TxnList from '../components/TxnList';

function Kpi({ label, cents, tone, note }: { label: string; cents: number; tone: string; note?: string }) {
  const v = useCountUp(cents);
  return (
    <div className={`kpi tile--${tone}`} data-reveal>
      <span className="mono kpi-label">{label}</span>
      <strong className="kpi-num">{usd(v, 0)}</strong>
      {note && <span className="kpi-note">{note}</span>}
    </div>
  );
}

export default function Overview() {
  const [o, setO] = useState<O | null>(null);
  const [txns, setTxns] = useState<Txn[]>([]);
  const [amt, setAmt] = useState('5000');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [err, setErr] = useState('');
  const load = useCallback(() => {
    Promise.all([api.overview(), api.transactions()]).then(([a, b]) => { setO(a); setTxns(b.transactions.slice(0, 6)); }).catch((e) => setErr(e.message));
  }, []);
  useEffect(load, [load]);
  useReveal(o);

  const move = async (direction: 'to_treasury' | 'to_checking') => {
    const cents = Math.round(Number(amt) * 100);
    if (!Number.isFinite(cents) || cents < 100) { setMsg({ ok: false, text: 'Enter at least $1.' }); return; }
    try {
      await api.move(direction, cents);
      setMsg({ ok: true, text: `${usd(cents)} moved ${direction === 'to_treasury' ? 'into Treasury' : 'back to Operating'}.` });
      load();
    } catch (e) { setMsg({ ok: false, text: (e as Error).message }); }
  };

  const maxCat = Math.max(1, ...(o?.spendByCategory.map((c) => c.total) ?? [1]));
  return (
    <AppShell title={o ? o.company : 'Loading…'} kicker="Workspace · Overview">
      {err && <p className="error" role="alert">{err}</p>}
      {o && (
        <>
          <div className="kpis">
            <Kpi label="OPERATING" cents={o.checkingCents} tone="lime" note="available to cards" />
            <Kpi label="TREASURY" cents={o.treasuryCents} tone="lilac" note={`${(o.treasuryApy * 100).toFixed(1)}% demo APY`} />
            <Kpi label="CASHBACK EARNED" cents={o.cashbackCents} tone="yellow" note="credited on approval" />
            <div className="kpi tile--dark" data-reveal>
              <span className="mono kpi-label">SWIPES</span>
              <strong className="kpi-num">{o.approved}<small> ok</small> · {o.declined}<small> no</small></strong>
              <span className="kpi-note">{o.activeCards}/{o.cards} cards active</span>
            </div>
          </div>
          <div className="grid2">
            <section className="panel" data-reveal aria-labelledby="cat-h">
              <h2 id="cat-h">Spend by category</h2>
              <ul className="pillbars">
                {o.spendByCategory.map((c) => (
                  <li key={c.category}>
                    <span className="pb-label">{catEmoji[c.category]} {c.category}</span>
                    <span className="pb-track"><i style={{ width: `${(c.total / maxCat) * 100}%` }} /></span>
                    <span className="mono pb-val">{usd(c.total, 0)}</span>
                  </li>
                ))}
              </ul>
            </section>
            <section className="panel panel--lilac" data-reveal aria-labelledby="tr-h">
              <h2 id="tr-h">Treasury sweep</h2>
              <p>Projected yearly yield: <strong>{usd(o.projectedYieldCents, 0)}</strong> <span className="mono small">(illustrative)</span></p>
              <label className="field">
                <span>Amount (USD)</span>
                <input inputMode="decimal" value={amt} onChange={(e) => setAmt(e.target.value.replace(/[^0-9.]/g, ''))} />
              </label>
              <div className="cta-row">
                <button className="btn btn--dark" onClick={() => move('to_treasury')}>Sweep to Treasury</button>
                <button className="btn btn--ghost" onClick={() => move('to_checking')}>Back to Operating</button>
              </div>
              {msg && <p className={msg.ok ? 'ok' : 'error'} role="status">{msg.text}</p>}
            </section>
          </div>
          <section className="panel" data-reveal aria-labelledby="rec-h">
            <div className="panel-head"><h2 id="rec-h">Latest activity</h2><Link to="/app/activity" className="link">See all →</Link></div>
            <TxnList txns={txns} />
          </section>
        </>
      )}
    </AppShell>
  );
}
