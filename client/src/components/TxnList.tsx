import { catEmoji, usd, type Txn } from '../lib/api';

export default function TxnList({ txns }: { txns: Txn[] }) {
  if (!txns.length) return <p className="empty">No transactions yet. Swipe a card to see one here.</p>;
  return (
    <ul className="txns">
      {txns.map((t) => (
        <li key={t.id} className={`txn txn--${t.status}`}>
          <span className="txn-icon" aria-hidden>{t.category ? catEmoji[t.category] : '🏦'}</span>
          <span className="txn-main">
            <strong>{t.merchant}</strong>
            <span className="small">{t.card_nickname ? `${t.card_nickname} •••• ${t.card_last4} · ` : ''}{t.reason}</span>
          </span>
          <span className="txn-right">
            <span className="mono">{t.kind === 'transfer' ? '' : '−'}{usd(t.amount_cents)}</span>
            <span className={`badge badge--${t.status}`}>{t.status}{t.cashback_cents ? ` · +${usd(t.cashback_cents)}` : ''}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
