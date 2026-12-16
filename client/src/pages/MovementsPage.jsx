import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../api/client.js';
import { IconHistory } from '../components/Icons.jsx';
import { formatDateTime, formatDelta, formatQty } from '../lib/format.js';

const TYPE_TABS = [
  { value: '', label: 'All' },
  { value: 'in', label: 'Stock in' },
  { value: 'out', label: 'Stock out' },
  { value: 'adjust', label: 'Stock count' },
];

const TYPE_LABELS = { in: 'Stock in', out: 'Stock out', adjust: 'Stock count' };
const LIMIT = 50;

export default function MovementsPage() {
  const [type, setType] = useState('');
  const [movements, setMovements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    setLoading(true);
    try {
      const query = new URLSearchParams({ limit: String(LIMIT) });
      if (type) query.set('type', type);
      const data = await apiRequest(`/movements?${query.toString()}`);
      setMovements(data.movements);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [type]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <p className="eyebrow">Audit log</p>
          <h1>Stock history</h1>
          <p className="page-sub">
            Every stock change, newest first. The {LIMIT} most recent changes are shown.
          </p>
        </div>
      </header>

      <div className="card card-table">
        <div className="history-head">
          <div className="type-tabs" role="tablist" aria-label="Filter by movement type">
            {TYPE_TABS.map((tab) => (
              <button
                key={tab.value || 'all'}
                type="button"
                role="tab"
                aria-selected={type === tab.value}
                className={`type-tab${type === tab.value ? ' active' : ''}`}
                onClick={() => setType(tab.value)}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {error ? (
          <div className="state-block">
            <h3>Could not load stock history</h3>
            <p>{error}</p>
            <button type="button" className="btn btn-outline" onClick={load}>
              Try again
            </button>
          </div>
        ) : loading ? (
          <div className="page-loader">
            <span className="spinner" aria-hidden="true" />
            Loading stock history…
          </div>
        ) : movements.length === 0 ? (
          <div className="state-block">
            <span className="state-icon">
              <IconHistory size={26} />
            </span>
            <h3>{type ? 'No changes of this type yet' : 'No stock changes yet'}</h3>
            <p>
              {type
                ? 'Pick another type or choose All to see every stock change.'
                : 'Add a product with opening stock, or record stock in and stock out from the Products page.'}
            </p>
            {type ? (
              <button type="button" className="btn btn-outline" onClick={() => setType('')}>
                Show all changes
              </button>
            ) : (
              <Link to="/products" className="btn btn-primary">
                Go to products
              </Link>
            )}
          </div>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>When</th>
                  <th>Product</th>
                  <th>Type</th>
                  <th className="num">Change</th>
                  <th className="num">Balance after</th>
                  <th>Note</th>
                </tr>
              </thead>
              <tbody>
                {movements.map((movement) => {
                  const unit = movement.product?.unit || '';
                  const direction =
                    movement.delta > 0 ? 'up' : movement.delta < 0 ? 'down' : 'flat';
                  return (
                    <tr key={movement.id}>
                      <td className="nowrap">{formatDateTime(movement.createdAt)}</td>
                      <td>
                        <div className="cell-main">
                          <span className="cell-title">
                            {movement.product?.name || 'Deleted product'}
                          </span>
                          <span className="cell-sub">{movement.product?.sku || '—'}</span>
                        </div>
                      </td>
                      <td>
                        <span className={`type-tag type-tag-${movement.type}`}>
                          {TYPE_LABELS[movement.type]}
                        </span>
                      </td>
                      <td className="num">
                        <span className={`delta delta-${direction}`}>
                          {formatDelta(movement.delta)} {unit}
                        </span>
                      </td>
                      <td className="num">{formatQty(movement.balanceAfter, unit)}</td>
                      <td className="note-cell">{movement.note || <span className="muted">—</span>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
