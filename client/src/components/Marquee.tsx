export default function Marquee({ items, tone = 'lime' }: { items: string[]; tone?: 'lime' | 'dark' }) {
  const row = [...items, ...items];
  return (
    <div className={`marquee marquee--${tone}`} aria-hidden>
      <div className="marquee-track">{row.map((t, i) => <span key={i}>{t}<b> / </b></span>)}</div>
    </div>
  );
}
