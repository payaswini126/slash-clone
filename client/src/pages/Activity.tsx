import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import AppShell from './AppShell';
import TxnList from '../components/TxnList';
import { api, type Txn } from '../lib/api';
import { withViewTransition } from '../lib/motion';

const FILTERS = [{ k: '', l: 'All' }, { k: 'approved', l: 'Approved' }, { k: 'declined', l: 'Declined' }];

export default function Activity() {
  const [f, setF] = useState('');
  const [txns, setTxns] = useState<Txn[] | null>(null);
  const [err, setErr] = useState('');
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const [ind, setInd] = useState({ left: 0, width: 0 });
  useEffect(() => { api.transactions(f).then((r) => withViewTransition(() => setTxns(r.transactions))).catch((e) => setErr(e.message)); }, [f]);
  useLayoutEffect(() => { const el = refs.current[FILTERS.findIndex((x) => x.k === f)]; if (el) setInd({ left: el.offsetLeft, width: el.offsetWidth }); }, [f]);
  return (
    <AppShell title="Activity" kicker="Workspace · Ledger">
      <div className="seg seg--light" role="group" aria-label="Filter by status">
        <span className="seg-ind" style={{ transform: `translateX(${ind.left}px)`, width: ind.width }} aria-hidden />
        {FILTERS.map((x, i) => (
          <button key={x.k || 'all'} ref={(el) => { refs.current[i] = el; }} aria-pressed={f === x.k} className={f === x.k ? 'on' : ''} onClick={() => setF(x.k)}>{x.l}</button>
        ))}
      </div>
      {err && <p className="error" role="alert">{err}</p>}
      <section className="panel" style={{ viewTransitionName: 'ledger' }}>{txns ? <TxnList txns={txns} /> : <p className="empty">Loading…</p>}</section>
      <button className="btn btn--ghost" onClick={() => api.reset().then(() => api.transactions(f)).then((r) => setTxns(r.transactions))}>Reset demo data</button>
    </AppShell>
  );
}
