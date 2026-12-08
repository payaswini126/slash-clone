import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AppShell from './AppShell';
import CardFace from '../components/CardFace';
import { api, catEmoji, type Card, type Category, type Meta, type Period } from '../lib/api';
import { useReveal, withViewTransition } from '../lib/motion';

export default function Cards() {
  const [cards, setCards] = useState<Card[] | null>(null);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [err, setErr] = useState('');
  const [form, setForm] = useState({ nickname: '', holder: '', limit: '500', period: 'monthly' as Period, merchantLock: '', cats: [] as Category[], color: 'mint' });
  const nav = useNavigate();
  useEffect(() => { Promise.all([api.cards(), api.meta()]).then(([c, m]) => { setCards(c.cards); setMeta(m); }).catch((e) => setErr(e.message)); }, []);
  useReveal(cards);

  const toggleCat = (c: Category) => setForm((f) => ({ ...f, cats: f.cats.includes(c) ? f.cats.filter((x) => x !== c) : [...f.cats, c] }));
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErr('');
    try {
      const { card } = await api.createCard({ nickname: form.nickname, holder: form.holder, limitCents: Math.round(Number(form.limit) * 100), period: form.period,
        merchantLock: form.merchantLock || null, categoryLocks: form.cats, color: form.color });
      withViewTransition(() => nav(`/app/cards/${card.id}`));
    } catch (e2) { setErr((e2 as Error).message); }
  };

  return (
    <AppShell title="Cards" kicker="Workspace · Virtual cards">
      <div className="cards-layout">
        <section aria-label="Your cards" className="card-grid">
          {cards?.map((c, i) => (
            <Link key={c.id} to={`/app/cards/${c.id}`} className="card-link" data-reveal style={{ transitionDelay: `${i * 60}ms` }}
              onClick={(e) => { e.preventDefault(); withViewTransition(() => nav(`/app/cards/${c.id}`)); }} aria-label={`Open ${c.nickname} card`}>
              <CardFace card={c} />
            </Link>
          ))}
          {!cards && !err && <p className="empty">Loading cards…</p>}
        </section>
        <form className="panel panel--form" onSubmit={submit} aria-labelledby="new-h" data-reveal>
          <h2 id="new-h">Issue a virtual card</h2>
          <label className="field"><span>Nickname</span><input required minLength={2} maxLength={40} value={form.nickname} placeholder="e.g. Figma seats" onChange={(e) => setForm({ ...form, nickname: e.target.value })} /></label>
          <label className="field"><span>Cardholder</span><input required minLength={2} maxLength={40} value={form.holder} placeholder="e.g. Design team" onChange={(e) => setForm({ ...form, holder: e.target.value })} /></label>
          <div className="row2">
            <label className="field"><span>Limit (USD)</span><input required inputMode="decimal" value={form.limit} onChange={(e) => setForm({ ...form, limit: e.target.value.replace(/[^0-9.]/g, '') })} /></label>
            <label className="field"><span>Applies</span>
              <select value={form.period} onChange={(e) => setForm({ ...form, period: e.target.value as Period })}>
                <option value="monthly">per month</option><option value="per_txn">per purchase</option><option value="lifetime">total budget</option>
              </select>
            </label>
          </div>
          <label className="field"><span>Lock to one merchant (optional)</span>
            <input list="merchants" value={form.merchantLock} placeholder="any merchant" onChange={(e) => setForm({ ...form, merchantLock: e.target.value })} />
            <datalist id="merchants">{meta?.merchants.map((m) => <option key={m.name} value={m.name} />)}</datalist>
          </label>
          <fieldset className="field">
            <legend>Allowed categories (none selected = all)</legend>
            <div className="chips">
              {meta?.categories.map((c) => (
                <button type="button" key={c} className={`pill ${form.cats.includes(c) ? 'on' : ''}`} aria-pressed={form.cats.includes(c)} onClick={() => toggleCat(c)}>{catEmoji[c]} {c}</button>
              ))}
            </div>
          </fieldset>
          <fieldset className="field">
            <legend>Colour</legend>
            <div className="swatches">
              {meta?.colors.map((c) => (
                <button type="button" key={c} className={`swatch sw--${c} ${form.color === c ? 'on' : ''}`} aria-label={c} aria-pressed={form.color === c} onClick={() => setForm({ ...form, color: c })} />
              ))}
            </div>
          </fieldset>
          {err && <p className="error" role="alert">{err}</p>}
          <button className="btn btn--dark magnetic" type="submit">Create card →</button>
        </form>
      </div>
    </AppShell>
  );
}
