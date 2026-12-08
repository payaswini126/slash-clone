import type { Card } from '../lib/api';
import { periodLabel, usd } from '../lib/api';

export default function CardFace({ card, compact = false }: { card: Card; compact?: boolean }) {
  const pct = card.period === 'per_txn' ? 0 : Math.min(100, (card.spentCents / card.limitCents) * 100);
  return (
    <div className={`cardface cardface--${card.color} ${card.status === 'frozen' ? 'is-frozen' : ''} ${compact ? 'cardface--compact' : ''}`}
      style={{ viewTransitionName: `card-${card.id.slice(0, 8)}` }}>
      <div className="cardface-top">
        <span className="chip" aria-hidden />
        <span className="slashmark" aria-hidden>/</span>
      </div>
      <div className="cardface-name">{card.nickname}</div>
      <div className="cardface-meta mono">
        <span>•••• {card.last4}</span>
        <span>{card.status === 'frozen' ? '❄ frozen' : card.holder}</span>
      </div>
      <div className="cardface-limit mono">
        {usd(card.limitCents, 0)} {periodLabel[card.period]}
        {card.period !== 'per_txn' && <span className="bar" role="progressbar" aria-label="Limit used" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${pct}%` }} /></span>}
      </div>
    </div>
  );
}
