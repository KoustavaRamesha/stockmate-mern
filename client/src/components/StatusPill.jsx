const LABELS = { ok: 'In stock', low: 'Low stock', out: 'Out of stock' };

export default function StatusPill({ status }) {
  return (
    <span className={`pill pill-${status}`}>
      <span className="pill-dot" aria-hidden="true" />
      {LABELS[status] || status}
    </span>
  );
}
