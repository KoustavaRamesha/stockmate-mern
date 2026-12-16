import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiRequest } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import {
  IconAlert,
  IconBox,
  IconCheck,
  IconMinus,
  IconPlus,
  IconSwap,
  IconTag,
  IconXCircle,
} from '../components/Icons.jsx';
import StatusPill from '../components/StatusPill.jsx';
import StockModal from '../components/StockModal.jsx';
import { formatDateTime, formatDelta, formatMoney, formatNumber, formatQty } from '../lib/format.js';

const MOVE_LABEL = { in: 'Stock in', out: 'Stock out', adjust: 'Stock count' };

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function ActivityIcon({ type }) {
  if (type === 'in') return <IconPlus size={16} />;
  if (type === 'out') return <IconMinus size={16} />;
  return <IconSwap size={16} />;
}

export default function DashboardPage() {
  const { user } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [restockProduct, setRestockProduct] = useState(null);

  const load = useCallback(async () => {
    setError('');
    try {
      const data = await apiRequest('/dashboard/summary');
      setSummary(data.summary);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <div className="page-loader">
        <span className="spinner" aria-hidden="true" />
        Loading dashboard…
      </div>
    );
  }

  if (error || !summary) {
    return (
      <div className="page">
        <div className="state-block card">
          <h3>Could not load the dashboard</h3>
          <p>{error || 'Something went wrong.'}</p>
          <button type="button" className="btn btn-outline" onClick={load}>
            Try again
          </button>
        </div>
      </div>
    );
  }

  const { totals, lowStock, categories, recentMovements } = summary;
  const maxCategoryValue = Math.max(1, ...categories.map((category) => category.costValue));
  const firstName = user?.name?.trim().split(/\s+/)[0] || 'there';

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <p className="eyebrow">
            {greeting()}, {firstName}
          </p>
          <h1>Stock overview</h1>
          <p className="page-sub">Here is how your shop stock looks right now.</p>
        </div>
        <Link to="/products" className="btn btn-primary">
          <IconPlus size={17} />
          <span>Add product</span>
        </Link>
      </header>

      <section className="stat-grid" aria-label="Key numbers">
        <button type="button" className="stat-card" onClick={() => navigate('/products')}>
          <span className="stat-icon stat-icon-brand">
            <IconTag size={19} />
          </span>
          <span className="stat-label">Stock value (cost)</span>
          <span className="stat-value">{formatMoney(totals.costValue)}</span>
          <span className="stat-foot">Retail value {formatMoney(totals.retailValue)}</span>
        </button>

        <button type="button" className="stat-card" onClick={() => navigate('/products')}>
          <span className="stat-icon stat-icon-neutral">
            <IconBox size={19} />
          </span>
          <span className="stat-label">Products</span>
          <span className="stat-value">{formatNumber(totals.products)}</span>
          <span className="stat-foot">{formatNumber(totals.units)} units on hand</span>
        </button>

        <button
          type="button"
          className={`stat-card${totals.lowStock > 0 ? ' stat-card-warn' : ''}`}
          onClick={() => navigate('/products?stockStatus=low')}
        >
          <span className="stat-icon stat-icon-warn">
            <IconAlert size={19} />
          </span>
          <span className="stat-label">Low stock</span>
          <span className="stat-value">{formatNumber(totals.lowStock)}</span>
          <span className="stat-foot">At or below reorder level</span>
        </button>

        <button
          type="button"
          className={`stat-card${totals.outOfStock > 0 ? ' stat-card-danger' : ''}`}
          onClick={() => navigate('/products?stockStatus=out')}
        >
          <span className="stat-icon stat-icon-danger">
            <IconXCircle size={19} />
          </span>
          <span className="stat-label">Out of stock</span>
          <span className="stat-value">{formatNumber(totals.outOfStock)}</span>
          <span className="stat-foot">Nothing left on the shelf</span>
        </button>
      </section>

      <div className="dash-grid">
        <section className="card">
          <div className="card-head">
            <div>
              <h2>Needs attention</h2>
              <p className="card-sub">Products at or below their reorder level.</p>
            </div>
            <Link to="/products?stockStatus=low" className="link">
              View low stock
            </Link>
          </div>

          {lowStock.length === 0 ? (
            <div className="empty-inline">
              <span className="empty-icon">
                <IconCheck size={19} />
              </span>
              <div>
                <strong>All good.</strong>
                <p>Every product is above its reorder level.</p>
              </div>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th className="num">In stock</th>
                    <th>Status</th>
                    <th>
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {lowStock.map((product) => (
                    <tr key={product.id}>
                      <td>
                        <div className="cell-main">
                          <span className="cell-title">{product.name}</span>
                          <span className="cell-sub">
                            {product.sku} · reorder at {formatQty(product.reorderLevel, product.unit)}
                          </span>
                        </div>
                      </td>
                      <td className="num">{formatQty(product.quantity, product.unit)}</td>
                      <td>
                        <StatusPill status={product.stockStatus} />
                      </td>
                      <td className="cell-actions">
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => setRestockProduct(product)}
                        >
                          {product.stockStatus === 'out' ? 'Restock' : 'Add stock'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="card">
          <div className="card-head">
            <div>
              <h2>Stock by category</h2>
              <p className="card-sub">Value at cost price.</p>
            </div>
          </div>

          {categories.length === 0 ? (
            <p className="empty-text">Add products to see a category breakdown.</p>
          ) : (
            <ul className="category-list">
              {categories.map((category) => (
                <li key={category.category}>
                  <div className="category-row">
                    <span className="category-name">{category.category}</span>
                    <span className="category-value">{formatMoney(category.costValue)}</span>
                  </div>
                  <div className="bar" aria-hidden="true">
                    <span
                      className="bar-fill"
                      style={{
                        width: `${Math.max(6, Math.round((category.costValue / maxCategoryValue) * 100))}%`,
                      }}
                    />
                  </div>
                  <span className="category-meta">
                    {category.products} {category.products === 1 ? 'product' : 'products'} ·{' '}
                    {formatNumber(category.units)} {category.units === 1 ? 'unit' : 'units'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card card-wide">
          <div className="card-head">
            <div>
              <h2>Recent stock activity</h2>
              <p className="card-sub">The last 6 stock changes in your shop.</p>
            </div>
            <Link to="/history" className="link">
              View full history
            </Link>
          </div>

          {recentMovements.length === 0 ? (
            <p className="empty-text">
              No stock changes yet. Add a product with opening stock to see activity here.
            </p>
          ) : (
            <ul className="activity-list">
              {recentMovements.map((movement) => {
                const unit = movement.product?.unit || '';
                const direction = movement.delta > 0 ? 'up' : movement.delta < 0 ? 'down' : 'flat';
                return (
                  <li key={movement.id} className="activity-item">
                    <span className={`activity-icon activity-${movement.type}`}>
                      <ActivityIcon type={movement.type} />
                    </span>
                    <div className="activity-body">
                      <p className="activity-title">
                        <strong>{movement.product?.name || 'Deleted product'}</strong>{' '}
                        <span className={`delta delta-${direction}`}>
                          {formatDelta(movement.delta)} {unit}
                        </span>
                      </p>
                      <p className="activity-sub">
                        {MOVE_LABEL[movement.type]}
                        {movement.note ? ` · ${movement.note}` : ''} · balance{' '}
                        {formatQty(movement.balanceAfter, unit)}
                      </p>
                    </div>
                    <time className="activity-time" dateTime={movement.createdAt}>
                      {formatDateTime(movement.createdAt)}
                    </time>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {restockProduct && (
        <StockModal
          key={restockProduct.id}
          product={restockProduct}
          initialType="in"
          onClose={() => setRestockProduct(null)}
          onDone={(result) => {
            setRestockProduct(null);
            notify(
              `${result.product.name} now has ${formatQty(result.product.quantity, result.product.unit)} in stock.`,
            );
            load();
          }}
        />
      )}
    </div>
  );
}
