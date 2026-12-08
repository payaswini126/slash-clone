import { useEffect, useRef } from 'react';
import { reducedMotion } from '../lib/motion';

type Chip = { x: number; y: number; vx: number; vy: number; r: number; vr: number; w: number; h: number; c: string; last4: string; flash: number; ok: boolean };
type Coin = { x: number; y: number; vx: number; vy: number; life: number; c: string };
const COLORS = ['#D4FF3F', '#A99BF0', '#F26B5B', '#F9D65C', '#BDEFD5', '#6FA8F5', '#F7A8D8'];

/**
 * Interactive hero: candy-coloured cards float in a field. Moving the cursor draws a slash trail that
 * "authorises" any card it cuts (approved cards burst into cashback coins), dragging flings cards,
 * and scrolling tilts and lifts the whole field.
 */
export default function HeroField({ onAuth }: { onAuth?: (ok: boolean) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const cb = useRef(onAuth); cb.current = onAuth;

  useEffect(() => {
    const cv = ref.current!; const ctx = cv.getContext('2d')!;
    const still = reducedMotion();
    let w = 0, h = 0, dpr = 1, raf = 0, scrollY = 0;
    const chips: Chip[] = []; const coins: Coin[] = []; const trail: { x: number; y: number; t: number }[] = [];
    let drag: { chip: Chip; ox: number; oy: number; px: number; py: number } | null = null;

    const resize = () => {
      const r = cv.getBoundingClientRect(); dpr = Math.min(2, window.devicePixelRatio || 1);
      w = r.width; h = r.height; cv.width = w * dpr; cv.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!chips.length) {
        const n = w < 600 ? 7 : 12;
        for (let i = 0; i < n; i++) {
          const s = w < 600 ? 0.7 : 1;
          chips.push({ x: Math.random() * w, y: Math.random() * h, vx: (Math.random() - 0.5) * 0.5, vy: (Math.random() - 0.5) * 0.5,
            r: (Math.random() - 0.5) * 0.8, vr: (Math.random() - 0.5) * 0.004, w: 118 * s, h: 74 * s, c: COLORS[i % COLORS.length],
            last4: String(1000 + Math.floor(Math.random() * 9000)), flash: 0, ok: true });
        }
      }
    };

    const local = (e: PointerEvent) => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const hit = (p: { x: number; y: number }) => chips.slice().reverse().find((c) => {
      const dx = p.x - c.x, dy = p.y - c.y; const cos = Math.cos(-c.r), sin = Math.sin(-c.r);
      const lx = dx * cos - dy * sin, ly = dx * sin + dy * cos; return Math.abs(lx) < c.w / 2 && Math.abs(ly) < c.h / 2;
    });
    const auth = (c: Chip) => {
      if (c.flash > 0) return;
      c.ok = Math.random() > 0.22; c.flash = 1; cb.current?.(c.ok);
      if (c.ok) for (let i = 0; i < 14; i++) coins.push({ x: c.x, y: c.y, vx: (Math.random() - 0.5) * 6, vy: -Math.random() * 6 - 1, life: 1, c: i % 2 ? '#F9D65C' : '#D4FF3F' });
    };

    const move = (e: PointerEvent) => {
      const p = local(e);
      if (drag) {
        drag.chip.vx = (p.x - drag.px) * 0.6; drag.chip.vy = (p.y - drag.py) * 0.6;
        drag.chip.x = p.x - drag.ox; drag.chip.y = p.y - drag.oy; drag.px = p.x; drag.py = p.y; return;
      }
      trail.push({ x: p.x, y: p.y, t: performance.now() });
      const prev = trail[trail.length - 2];
      if (prev && Math.hypot(p.x - prev.x, p.y - prev.y) > 14) { const c = hit(p); if (c) auth(c); }
      for (const c of chips) { const dx = c.x - p.x, dy = c.y - p.y, d = Math.hypot(dx, dy); if (d < 140 && d > 0) { c.vx += (dx / d) * 0.35; c.vy += (dy / d) * 0.35; } }
    };
    const down = (e: PointerEvent) => { const p = local(e); const c = hit(p); if (c) { drag = { chip: c, ox: p.x - c.x, oy: p.y - c.y, px: p.x, py: p.y }; cv.setPointerCapture(e.pointerId); cv.style.cursor = 'grabbing'; } };
    const up = () => { if (drag) { auth(drag.chip); drag = null; cv.style.cursor = ''; } };
    const onScroll = () => { scrollY = window.scrollY; };

    const rr = (x: number, y: number, ww: number, hh: number, rad: number) => { ctx.beginPath(); ctx.roundRect(x, y, ww, hh, rad); };
    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      const lift = Math.min(1, scrollY / 600);
      ctx.save(); ctx.translate(0, -lift * 80);
      for (const c of chips) {
        if (!still && drag?.chip !== c) {
          c.x += c.vx; c.y += c.vy; c.r += c.vr + lift * 0.003; c.vx *= 0.985; c.vy *= 0.985;
          c.vx += (Math.random() - 0.5) * 0.04; c.vy += (Math.random() - 0.5) * 0.04;
          if (c.x < c.w / 2 || c.x > w - c.w / 2) { c.vx *= -1; c.x = Math.max(c.w / 2, Math.min(w - c.w / 2, c.x)); }
          if (c.y < c.h / 2 || c.y > h - c.h / 2) { c.vy *= -1; c.y = Math.max(c.h / 2, Math.min(h - c.h / 2, c.y)); }
        }
        c.flash = Math.max(0, c.flash - 0.012);
        ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.r);
        ctx.shadowColor = 'rgba(17,17,17,.18)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 8;
        rr(-c.w / 2, -c.h / 2, c.w, c.h, 14); ctx.fillStyle = c.c; ctx.fill(); ctx.shadowColor = 'transparent';
        ctx.lineWidth = 2; ctx.strokeStyle = '#111'; ctx.stroke();
        ctx.fillStyle = '#111'; ctx.font = `600 ${c.w * 0.1}px "JetBrains Mono", monospace`;
        ctx.fillText(`•••• ${c.last4}`, -c.w / 2 + 10, c.h / 2 - 12);
        rr(-c.w / 2 + 10, -c.h / 2 + 10, c.w * 0.2, c.h * 0.2, 4); ctx.fillStyle = 'rgba(17,17,17,.75)'; ctx.fill();
        ctx.strokeStyle = '#111'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(c.w / 2 - 22, -c.h / 2 + 10); ctx.lineTo(c.w / 2 - 32, -c.h / 2 + 30); ctx.stroke();
        if (c.flash > 0) {
          ctx.globalAlpha = Math.min(1, c.flash * 2); rr(-c.w / 2, -c.h / 2, c.w, c.h, 14); ctx.fillStyle = c.ok ? '#111' : '#F26B5B'; ctx.fill();
          ctx.fillStyle = c.ok ? '#D4FF3F' : '#111'; ctx.font = `700 ${c.w * 0.13}px "Space Grotesk", sans-serif`; ctx.textAlign = 'center';
          ctx.fillText(c.ok ? 'APPROVED' : 'DECLINED', 0, 6); ctx.textAlign = 'start'; ctx.globalAlpha = 1;
        }
        ctx.restore();
      }
      ctx.restore();
      for (let i = coins.length - 1; i >= 0; i--) {
        const k = coins[i]; k.x += k.vx; k.y += k.vy; k.vy += 0.18; k.life -= 0.015;
        if (k.life <= 0) { coins.splice(i, 1); continue; }
        ctx.globalAlpha = k.life; ctx.beginPath(); ctx.arc(k.x, k.y - lift * 80, 5, 0, Math.PI * 2); ctx.fillStyle = k.c; ctx.fill();
        ctx.lineWidth = 1.5; ctx.strokeStyle = '#111'; ctx.stroke(); ctx.globalAlpha = 1;
      }
      const now = performance.now();
      while (trail.length && now - trail[0].t > 260) trail.shift();
      if (trail.length > 1) {
        ctx.lineCap = 'round';
        for (let i = 1; i < trail.length; i++) {
          const a = 1 - (now - trail[i].t) / 260; ctx.strokeStyle = `rgba(17,17,17,${a})`; ctx.lineWidth = 2 + a * 7;
          ctx.beginPath(); ctx.moveTo(trail[i - 1].x, trail[i - 1].y); ctx.lineTo(trail[i].x, trail[i].y); ctx.stroke();
        }
      }
      if (!still || drag || coins.length || trail.length) raf = requestAnimationFrame(draw);
    };
    const kick = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); };

    resize(); kick();
    const ro = new ResizeObserver(() => { resize(); kick(); }); ro.observe(cv);
    cv.addEventListener('pointermove', (e) => { move(e); if (still) kick(); });
    cv.addEventListener('pointerdown', down);
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener('scroll', onScroll); };
  }, []);

  return <canvas ref={ref} className="hero-field" aria-label="Interactive field of floating cards. Move to slash, drag to fling." role="img" />;
}
