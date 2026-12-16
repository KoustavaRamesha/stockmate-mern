import { useState } from 'react';
import Modal from './Modal.jsx';
import { apiRequest } from '../api/client.js';
import { UNITS } from '../lib/constants.js';

const SKU_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;
const MAX_PRICE = 1_000_000_000;
const MAX_QUANTITY = 100_000_000;

function toNumber(text, fallback) {
  const trimmed = String(text).trim();
  if (trimmed === '') return fallback;
  return Number(trimmed);
}

function validateForm(form, isEdit) {
  const errors = {};

  if (!form.name.trim()) errors.name = 'Product name is required.';
  if (!form.sku.trim()) errors.sku = 'SKU is required.';
  else if (!SKU_PATTERN.test(form.sku.trim())) {
    errors.sku = 'Use letters, numbers, dashes and underscores only.';
  }
  if (!form.category.trim()) errors.category = 'Category is required.';

  const numberRules = [
    ['costPrice', 'Cost price', MAX_PRICE],
    ['sellingPrice', 'Selling price', MAX_PRICE],
    ['reorderLevel', 'Reorder level', MAX_QUANTITY],
  ];
  if (!isEdit) numberRules.push(['quantity', 'Opening stock', MAX_QUANTITY]);

  for (const [key, label, max] of numberRules) {
    const trimmed = form[key].trim();
    if (trimmed === '') continue; // blank optional numbers use the server default
    const value = Number(trimmed);
    if (!Number.isFinite(value)) errors[key] = `${label} must be a number.`;
    else if (value < 0) errors[key] = `${label} cannot be negative.`;
    else if (value > max) errors[key] = `${label} is too large.`;
  }

  return errors;
}

/**
 * Create or edit a product. In create mode it also takes the opening stock.
 * Quantity is not editable in edit mode: stock changes go through StockModal.
 */
export default function ProductFormModal({ product, categories, onClose, onDone }) {
  const isEdit = Boolean(product);

  const [form, setForm] = useState(() => ({
    name: product?.name ?? '',
    sku: product?.sku ?? '',
    category: product?.category ?? '',
    unit: product?.unit ?? 'pcs',
    costPrice: product ? String(product.costPrice) : '',
    sellingPrice: product ? String(product.sellingPrice) : '',
    quantity: product ? String(product.quantity) : '',
    reorderLevel: product ? String(product.reorderLevel) : '5',
    supplier: product?.supplier ?? '',
    note: product?.note ?? '',
  }));
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const setField = (key) => (event) => {
    const { value } = event.target;
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    const nextErrors = validateForm(form, isEdit);
    setErrors(nextErrors);
    setMessage('');
    if (Object.keys(nextErrors).length > 0) return;

    const payload = {
      name: form.name.trim(),
      sku: form.sku.trim().toUpperCase(),
      category: form.category.trim(),
      unit: form.unit,
      costPrice: toNumber(form.costPrice, 0),
      sellingPrice: toNumber(form.sellingPrice, 0),
      reorderLevel: toNumber(form.reorderLevel, 5),
      supplier: form.supplier.trim(),
      note: form.note.trim(),
    };
    if (!isEdit) payload.quantity = toNumber(form.quantity, 0);

    setBusy(true);
    try {
      const data = isEdit
        ? await apiRequest(`/products/${product.id}`, { method: 'PATCH', body: payload })
        : await apiRequest('/products', { method: 'POST', body: payload });
      onDone(data.product);
    } catch (err) {
      setErrors(err.fields || {});
      setMessage(err.message || 'Could not save the product. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const inputClass = (key) => `input${errors[key] ? ' input-error' : ''}`;

  return (
    <Modal
      title={isEdit ? 'Edit product' : 'Add product'}
      subtitle={isEdit ? `Update details for ${product.sku}.` : 'Add an item you keep in your shop.'}
      onClose={onClose}
      size="lg"
    >
      <form onSubmit={handleSubmit} noValidate>
        {message && (
          <div className="alert alert-error" role="alert">
            {message}
          </div>
        )}

        <div className="field">
          <label htmlFor="product-name">Product name</label>
          <input
            id="product-name"
            className={inputClass('name')}
            type="text"
            maxLength={80}
            placeholder="e.g. Basmati Rice"
            value={form.name}
            onChange={setField('name')}
            aria-invalid={Boolean(errors.name)}
            autoFocus
          />
          {errors.name && <p className="field-error">{errors.name}</p>}
        </div>

        <div className="form-grid">
          <div className="field">
            <label htmlFor="product-sku">SKU (your item code)</label>
            <input
              id="product-sku"
              className={inputClass('sku')}
              type="text"
              maxLength={32}
              placeholder="e.g. GRN-001"
              value={form.sku}
              onChange={setField('sku')}
              aria-invalid={Boolean(errors.sku)}
            />
            {errors.sku && <p className="field-error">{errors.sku}</p>}
          </div>

          <div className="field">
            <label htmlFor="product-category">Category</label>
            <input
              id="product-category"
              className={inputClass('category')}
              type="text"
              maxLength={40}
              list="category-options"
              placeholder="e.g. Grains"
              value={form.category}
              onChange={setField('category')}
              aria-invalid={Boolean(errors.category)}
            />
            <datalist id="category-options">
              {categories.map((category) => (
                <option key={category} value={category} />
              ))}
            </datalist>
            {errors.category && <p className="field-error">{errors.category}</p>}
          </div>

          <div className="field">
            <label htmlFor="product-unit">Unit</label>
            <select id="product-unit" className="select" value={form.unit} onChange={setField('unit')}>
              {UNITS.map((unit) => (
                <option key={unit.value} value={unit.value}>
                  {unit.label}
                </option>
              ))}
            </select>
            {errors.unit && <p className="field-error">{errors.unit}</p>}
          </div>

          <div className="field">
            <label htmlFor="product-supplier">Supplier (optional)</label>
            <input
              id="product-supplier"
              className={inputClass('supplier')}
              type="text"
              maxLength={80}
              placeholder="e.g. Kumar Traders"
              value={form.supplier}
              onChange={setField('supplier')}
            />
            {errors.supplier && <p className="field-error">{errors.supplier}</p>}
          </div>

          <div className="field">
            <label htmlFor="product-cost">Cost price (₹ per {form.unit})</label>
            <input
              id="product-cost"
              className={inputClass('costPrice')}
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              placeholder="0"
              value={form.costPrice}
              onChange={setField('costPrice')}
              aria-invalid={Boolean(errors.costPrice)}
            />
            {errors.costPrice && <p className="field-error">{errors.costPrice}</p>}
          </div>

          <div className="field">
            <label htmlFor="product-selling">Selling price (₹ per {form.unit})</label>
            <input
              id="product-selling"
              className={inputClass('sellingPrice')}
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              placeholder="0"
              value={form.sellingPrice}
              onChange={setField('sellingPrice')}
              aria-invalid={Boolean(errors.sellingPrice)}
            />
            {errors.sellingPrice && <p className="field-error">{errors.sellingPrice}</p>}
          </div>

          {!isEdit && (
            <div className="field">
              <label htmlFor="product-quantity">Opening stock ({form.unit})</label>
              <input
                id="product-quantity"
                className={inputClass('quantity')}
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                placeholder="0"
                value={form.quantity}
                onChange={setField('quantity')}
                aria-invalid={Boolean(errors.quantity)}
              />
              {errors.quantity ? (
                <p className="field-error">{errors.quantity}</p>
              ) : (
                <p className="field-hint">Stock you have right now. Leave blank for 0.</p>
              )}
            </div>
          )}

          <div className="field">
            <label htmlFor="product-reorder">Reorder level ({form.unit})</label>
            <input
              id="product-reorder"
              className={inputClass('reorderLevel')}
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              value={form.reorderLevel}
              onChange={setField('reorderLevel')}
              aria-invalid={Boolean(errors.reorderLevel)}
            />
            {errors.reorderLevel ? (
              <p className="field-error">{errors.reorderLevel}</p>
            ) : (
              <p className="field-hint">StockMate warns you when stock falls to this level.</p>
            )}
          </div>
        </div>

        {isEdit && (
          <p className="field-hint form-note">
            Stock is {form.quantity} {form.unit}. To change it, close this dialog and use the stock
            button on the product row. Every change is kept in the stock history.
          </p>
        )}

        <div className="field">
          <label htmlFor="product-note">Note (optional)</label>
          <textarea
            id="product-note"
            className={`input${errors.note ? ' input-error' : ''}`}
            rows={2}
            maxLength={500}
            placeholder="Shelf location, pack size, or anything useful"
            value={form.note}
            onChange={setField('note')}
          />
          {errors.note && <p className="field-error">{errors.note}</p>}
        </div>

        <div className="modal-actions">
          <button type="button" className="btn btn-outline" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Saving…' : isEdit ? 'Save changes' : 'Add product'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
