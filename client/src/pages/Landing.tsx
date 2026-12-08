import { useState } from 'react';
import { Link } from 'react-router-dom';
import HeroField from '../components/HeroField';
import Marquee from '../components/Marquee';
import { useReveal } from '../lib/motion';

const FEATURES = [
  { tone: 'lime', emoji: '🔒', title: 'A card for every vendor', body: 'Spin up a virtual card in seconds and lock it to one merchant. If that card leaks, nothing else can charge it.' },
  { tone: 'lilac', emoji: '🎚️', title: 'Limits that mean it', body: 'Per purchase, per month or a one-time budget. Swipes over the limit get declined before they turn into a surprise.' },
  { tone: 'coral', emoji: '🏷️', title: 'Category guardrails', body: 'Let the ads card buy ads and the travel card buy flights. Everything else bounces, with a clear reason.' },
  { tone: 'yellow', emoji: '🪙', title: 'Cashback on the boring stuff', body: '2% back on software and advertising, 1% on everything else, credited the moment a swipe clears. (Demo rates.)' },
  { tone: 'mint', emoji: '🏦', title: 'Idle cash goes to work', body: 'Sweep spare money from operating into a treasury bucket and watch the projected yearly yield update live.' },
  { tone: 'sky', emoji: '🧾', title: 'One clean ledger', body: 'Every approval and decline in one feed, filterable, with the exact rule that made the call.' },
];

export default function Landing() {
  useReveal();
  const [tally, setTally] = useState({ ok: 0, no: 0 });
  return (
    <main id="main">
      <section className="hero" aria-labelledby="hero-title">
        <HeroField onAuth={(ok) => setTally((t) => ({ ok: t.ok + (ok ? 1 : 0), no: t.no + (ok ? 0 : 1) }))} />
        <div className="hud hud--tl mono" aria-hidden>
          <span>OBLIQUE / AUTH STREAM · LIVE</span>
          <span>37.7749° N · 122.4194° W</span>
        </div>
        <div className="hud hud--tr mono" aria-live="polite">
          <span>APPROVED {String(tally.ok).padStart(3, '0')}</span>
          <span>DECLINED {String(tally.no).padStart(3, '0')}</span>
        </div>
        <div className="hero-copy">
          <p className="tag mono" data-reveal>2026 Edition · Clone No.06 · Educational</p>
          <h1 id="hero-title" data-reveal>Business cards that <em className="serif">follow</em> your rules.</h1>
          <p className="lede" data-reveal>Oblique gives every vendor, teammate and campaign its own virtual card with hard limits, then pays you cashback for the spend you meant to make.</p>
          <div className="cta-row" data-reveal>
            <Link to="/app" className="btn btn--dark magnetic">Try the live demo →</Link>
            <Link to="/app/cards" className="btn btn--ghost">Issue a card</Link>
          </div>
        </div>
        <span className="sticker sticker--a" aria-hidden>no sign-up ✶</span>
        <span className="sticker sticker--b" aria-hidden>2% back 🪙</span>
        <span className="sticker sticker--c" aria-hidden>declines explained!</span>
        <div className="hud hud--bl mono" aria-hidden>
          <span>DIRECTIONS:</span><span>1. Move to slash a card</span><span>2. Drag one and let go</span><span>3. Scroll</span>
        </div>
        <a href="#story" className="scroll-cue mono">Scroll to continue <span aria-hidden>↓</span></a>
      </section>

      <Marquee items={['Virtual cards', 'Merchant locks', 'Spend limits', 'Cashback', 'Treasury sweeps', 'Instant freeze', 'Decline reasons']} />

      <section id="story" className="story">
        <p className="mono kicker" data-reveal>01 · The problem</p>
        <h2 data-reveal>One shared company card is a <em className="serif">liability</em> with a logo.</h2>
        <div className="story-cols">
          <p data-reveal>A single card number lives in twelve SaaS dashboards, three ad accounts and someone's travel app. When one subscription renews at triple the price, you find out at month-end.</p>
          <p data-reveal>Oblique flips it: cards are cheap and disposable, rules are set up front, and every swipe is checked against them before money moves. You see why something was declined, not just that it was.</p>
        </div>
      </section>

      <section className="bento" aria-label="Features">
        {FEATURES.map((f, i) => (
          <article key={f.title} className={`tile tile--${f.tone} wipe`} data-reveal style={{ transitionDelay: `${i * 70}ms` }}>
            <span className="tile-emoji" aria-hidden>{f.emoji}</span>
            <h3>{f.title}</h3>
            <p>{f.body}</p>
          </article>
        ))}
      </section>

      <section className="howto" aria-labelledby="how-title">
        <p className="mono kicker" data-reveal>02 · How a swipe is judged</p>
        <h2 id="how-title" data-reveal>Six checks, in order, in <em className="serif">milliseconds</em>.</h2>
        <ol className="steps">
          {['Is the card frozen?', 'Does the merchant match the lock?', 'Is this category allowed?', 'Under the per-purchase limit?', 'Room left in the monthly or total budget?', 'Enough money in operating?'].map((s, i) => (
            <li key={s} data-reveal style={{ transitionDelay: `${i * 60}ms` }}><span className="mono">0{i + 1}</span>{s}</li>
          ))}
        </ol>
        <Link to="/app/cards" className="btn btn--lime magnetic" data-reveal>Test the rules yourself →</Link>
      </section>

      <Marquee tone="dark" items={['Built by Payaswini N', 'Educational clone', 'Inspired by Slash', 'React + Express + SQLite', 'Synthetic demo data']} />

      <footer className="footer">
        <p><strong>Oblique</strong> is an educational clone inspired by <a href="https://www.slash.com/" target="_blank" rel="noreferrer">Slash</a>, found on <a href="https://arrfounder.com/@kevinbai0" target="_blank" rel="noreferrer">Arrfounder</a>. Own code and copy, no affiliation. Not a bank; no real money moves.</p>
        <p className="mono">© 2026 Payaswini N · <a href="https://github.com/payaswini126/slash-clone" target="_blank" rel="noreferrer">Source on GitHub</a></p>
      </footer>
    </main>
  );
}
