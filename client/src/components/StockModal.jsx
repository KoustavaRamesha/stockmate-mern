import { useMemo, useState } from 'react';
import Modal from './Modal.jsx';
import { apiRequest } from '../api/client.js';
import { formatQty } from '../lib/format.js';

const TYPES = [
  { value: 'in', label: 'Stock in', hint: 'Goods received' },
  { value: 'out', label: 'Stock out', hint: 'Sold, used or damaged' },
  { value: 'adjust', label: 'Adjust count', hint: 'Set to counted stock' },
];

/**
 * Record one stock movement: stock in, stock out, or a stock count correction.
 * The preview shows the stock level before and after the change.
 */
export default function StockModal({ product, initialType = 'in', onClose, onDone }) {
  const [type, setType] = useState(initialType);
  const [quantity, setQuantity] = useState('');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const parsed = Number(quantity);
  const hasNumber = quantity.trim() !== '' && Number.isFinite(parsed) && parsed >= 0;

  const preview = useMemo(() => {
    if (!hasNumber) return null;
    if (type === 'in') return product.quantity + parsed;
    if (type === 'out') return product.quantity - parsed;
    return parsed;
  }, [hasNumber, parsed, type, product.quantity]);

  const selectType = (nextType) => {
    setType(nextType);
    setErrors({});
    setMessage('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    const nextErrors = {};
    if (quantity.trim() === '') nextErrors.quantity = 'Quantity is required.';
    else if (!Number.isFinite(parsed)) nextErrors.quantity = 'Quantity must be a number.';
    else if (parsed < 0) nextErrors.quantity = 'Quantity cannot be negative.';
    else if (type !== 'adjust' && parsed <= 0) nextErrors.quantity = 'Enter a quantity greater than 0.';
    else if (type === 'out' && parsed > product.quantity) {
      nextErrors.quantity = `Only ${formatQty(product.quantity, product.unit)} in stock.`;
    }

    setErrors(nextErrors);
    setMessage('');
    if (Object.keys(nextErrors).length > 0) return;

    setBusy(true);
    try {
      const data = await apiRequest(`/products/${product.id}/movements`, {
        method: 'POST',
        body: { type, quantity: parsed, note: note.trim() },
      });
      onDone(data);
    } catch (err) {
      setErrors(err.fields || {});
      setMessage(err.message || 'Could not update stock. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title={`Update stock · ${product.name}`}
      subtitle={`${product.sku} · currently ${formatQty(product.quantity, product.unit)} in stock`}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} noValidate>
        {message && (
          <div className="alert alert-error" role="alert">
            {message}
          </div>
        )}

        <div className="field">
          <span className="field-label" id="movement-type-label">
            What happened?
          </span>
          <div className="type-picker" role="group" aria-labelledby="movement-type-label">
            {TYPES.map((option) => (
              <button
                key={option.value}
                type="button"
                className={`type-option${type === option.value ? ' active' : ''}`}
                aria-pressed={type === option.value}
                onClick={() => selectType(option.value)}
              >
                <span className="type-option-title">{option.label}</span>
                <span className="type-option-hint">{option.hint}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="form-grid">
          <div className="field">
            <label htmlFor="stock-quantity">
              {type === 'adjust' ? 'Counted stock' : 'Quantity'} ({product.unit})
            </label>
            <input
              id="stock-quantity"
              className={`input${errors.quantity ? ' input-error' : ''}`}
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              placeholder={type === 'adjust' ? 'Stock you counted' : 'e.g. 10'}
              value={quantity}
              onChange={(event) => {
                setQuantity(event.target.value);
                if (errors.quantity) setErrors((prev) => ({ ...prev, quantity: undefined }));
              }}
              aria-invalid={Boolean(errors.quantity)}
              aria-describedby={errors.quantity ? 'stock-quantity-error' : undefined}
              autoFocus
            />
            {errors.quantity && (
              <p className="field-error" id="stock-quantity-error">
                {errors.quantity}
              </p>
            )}
          </div>

          <div className="field">
            <label htmlFor="stock-note">Note (optional)</label>
            <input
              id="stock-note"
              className={`input${errors.note ? ' input-error' : ''}`}
              type="text"
              maxLength={200}
              placeholder={
                type === 'in' ? 'e.g. Delivery from supplier' : type === 'out' ? 'e.g. Counter sales' : 'e.g. Monthly count'
              }
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
            {errors.note && <p className="field-error">{errors.note}</p>}
          </div>
        </div>

        <div className="stock-preview" aria-live="polite">
          <div>
            <span>Current stock</span>
            <strong>{formatQty(product.quantity, product.unit)}</strong>
          </div>
          <span className="stock-preview-arrow" aria-hidden="true">
            →
          </span>
          <div>
            <span>New stock</span>
            <strong className={preview !== null && preview < 0 ? 'text-danger' : ''}>
              {preview === null ? '—' : formatQty(preview, product.unit)}
            </strong>
          </div>
        </div>

        <div className="modal-actions">
          <button type="button" className="btn btn-outline" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Saving…' : type === 'adjust' ? 'Save stock count' : 'Save stock change'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
