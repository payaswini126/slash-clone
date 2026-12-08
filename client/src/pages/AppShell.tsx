import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { withViewTransition } from '../lib/motion';

const TABS = [
  { to: '/app', label: 'Overview' },
  { to: '/app/cards', label: 'Cards' },
  { to: '/app/activity', label: 'Activity' },
];

/** Dashboard frame with a segmented pill toggle; route changes run inside a View Transition. */
export default function AppShell({ title, kicker, children }: { title: string; kicker: string; children: ReactNode }) {
  const loc = useLocation(); const nav = useNavigate();
  const active = TABS.reduce((best, t, i) => (loc.pathname === t.to || loc.pathname.startsWith(t.to + '/')) && t.to.length >= TABS[best].to.length ? i : best, 0);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const [ind, setInd] = useState({ left: 0, width: 0 });
  useLayoutEffect(() => {
    const measure = () => { const el = refs.current[active]; if (el) setInd({ left: el.offsetLeft, width: el.offsetWidth }); };
    measure(); window.addEventListener('resize', measure); return () => window.removeEventListener('resize', measure);
  }, [active]);
  return (
    <main id="main" className="app">
      <div className="app-head">
        <div>
          <p className="mono kicker">{kicker}</p>
          <h1 className="app-title">{title}</h1>
        </div>
        <div className="seg" role="tablist" aria-label="Dashboard sections">
          <span className="seg-ind" style={{ transform: `translateX(${ind.left}px)`, width: ind.width }} aria-hidden />
          {TABS.map((t, i) => (
            <button key={t.to} ref={(el) => { refs.current[i] = el; }} role="tab" aria-selected={i === active}
              className={i === active ? 'on' : ''} onClick={() => withViewTransition(() => nav(t.to))}>{t.label}</button>
          ))}
        </div>
      </div>
      <div className="app-body">{children}</div>
      <p className="disclaimer mono">Educational clone inspired by Slash · demo workspace in your browser · synthetic data, no real money</p>
    </main>
  );
}
