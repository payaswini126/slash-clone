import { useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import Lenis from 'lenis';
import Nav from './components/Nav';
import Landing from './pages/Landing';
import Overview from './pages/Overview';
import Cards from './pages/Cards';
import CardDetail from './pages/CardDetail';
import Activity from './pages/Activity';
import NotFound from './pages/NotFound';
import { reducedMotion } from './lib/motion';
import './styles.css';

function SmoothScroll() {
  const { pathname } = useLocation();
  useEffect(() => {
    if (reducedMotion()) return;
    const lenis = new Lenis({ duration: 1.1, easing: (t) => 1 - Math.pow(1 - t, 4) });
    let raf = 0; const loop = (t: number) => { lenis.raf(t); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); lenis.destroy(); };
  }, []);
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  useEffect(() => {
    if (reducedMotion()) return;
    // Magnetic buttons: .magnetic elements lean toward the cursor.
    const move = (e: PointerEvent) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>('.magnetic'); if (!el) return;
      const r = el.getBoundingClientRect();
      el.style.translate = `${(e.clientX - r.left - r.width / 2) * 0.18}px ${(e.clientY - r.top - r.height / 2) * 0.25}px`;
    };
    const out = (e: PointerEvent) => { const el = (e.target as HTMLElement).closest<HTMLElement>('.magnetic'); if (el) el.style.translate = ''; };
    document.addEventListener('pointermove', move); document.addEventListener('pointerout', out);
    return () => { document.removeEventListener('pointermove', move); document.removeEventListener('pointerout', out); };
  }, []);
  return null;
}

function App() {
  return (
    <BrowserRouter>
      <a href="#main" className="skip">Skip to content</a>
      <SmoothScroll />
      <Nav />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/app" element={<Overview />} />
        <Route path="/app/cards" element={<Cards />} />
        <Route path="/app/cards/:id" element={<CardDetail />} />
        <Route path="/app/activity" element={<Activity />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
