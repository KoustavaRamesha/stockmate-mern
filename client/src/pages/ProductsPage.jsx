import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { apiRequest } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import { IconBox, IconEdit, IconPlus, IconSearch, IconSwap, IconTrash } from '../components/Icons.jsx';
import ProductFormModal from '../components/ProductFormModal.jsx';
import StatusPill from '../components/StatusPill.jsx';
import StockModal from '../components/StockModal.jsx';
import { formatMoney, formatNumber, formatQty } from '../lib/format.js';

const SORT_OPTIONS = [
  { value: '-updatedAt', label: 'Recently updated' },
  { value: 'name', label: 'Name (A–Z)' },
  { value: '-name', label: 'Name (Z–A)' },
  { value: 'quantity', label: 'Stock (low to high)' },
  { value: '-quantity', label: 'Stock (high to low)' },
  { value: '-value', label: 'Stock value (high to low)' },
];

const DEFAULT_FILTERS = { search: '', category: '', stockStatus: 'all', sort: '-updatedAt' };

export default function ProductsPage() {
  const { notify } = useToast();
  const [searchParams] = useSearchParams();

  const [filters, setFilters] = useState(() => ({
    ...DEFAULT_FILTERS,
    search: searchParams.get('search') || '',
    category: searchParams.get('category') || '',
    stockStatus: searchParams.get('stockStatus') || 'all',
  }));
  const [debouncedSearch, setDebouncedSearch] = useState(filters.search.trim());

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [stockProduct, setStockProduct] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  // Wait for a short pause in typing before searching.
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(filters.search.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [filters.search]);

  const loadProducts = useCallback(async () => {
    const params = new URLSearchParams();
    if (debouncedSearch) params.set('search', debouncedSearch);
    if (filters.category) params.set('category', filters.category);
    if (filters.stockStatus && filters.stockStatus !== 'all') {
      params.set('stockStatus', filters.stockStatus);
    }
    params.set('sort', filters.sort);

    setError('');
    try {
      const data = await apiRequest(`/products?${params.toString()}`);
      setProducts(data.products);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, filters.category, filters.stockStatus, filters.sort]);

  const loadCategories = useCallback(async () => {
    try {
      const data = await apiRequest('/products/categories');
      setCategories(data.categories);
    } catch {
      // The category filter list is not critical. Keep what we had.
    }
  }, []);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  const updateFilter = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const hasActiveFilters =
    Boolean(filters.search.trim()) ||
    Boolean(filters.category) ||
    filters.stockStatus !== 'all' ||
    filters.sort !== '-updatedAt';

  const clearFilters = () => setFilters({ ...DEFAULT_FILTERS });

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (product) => {
    setEditing(product);
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditing(null);
  };

  const handleSaved = (saved) => {
    const wasEdit = Boolean(editing);
    closeForm();
    notify(wasEdit ? `"${saved.name}" was updated.` : `"${saved.name}" was added to your products.`);
    loadProducts();
    loadCategories();
  };

  const handleStockDone = (result) => {
    setStockProduct(null);
    notify(
      `${result.product.name} now has ${formatQty(result.product.quantity, result.product.unit)} in stock.`,
    );
    loadProducts();
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      await apiRequest(`/products/${deleting.id}`, { method: 'DELETE' });
      notify(`"${deleting.name}" was deleted.`);
      setDeleting(null);
      loadProducts();
      loadCategories();
    } catch (err) {
      notify(err.message || 'Could not delete the product.', 'error');
      setDeleting(null);
    } finally {
      setDeleteBusy(false);
    }
  };

  const noProductsAtAll = !loading && !error && products.length === 0 && !hasActiveFilters;

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <p className="eyebrow">Catalogue</p>
          <h1>Products</h1>
          <p className="page-sub">
            {loading ? 'Loading your products…' : `${products.length} ${products.length === 1 ? 'product' : 'products'} shown`}
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openCreate}>
          <IconPlus size={17} />
          <span>Add product</span>
        </button>
      </header>

      <div className="toolbar card" role="search" aria-label="Filter products">
        <div className="search-box">
          <IconSearch size={18} />
          <input
            className="input"
            type="search"
            placeholder="Search name, SKU or supplier"
            aria-label="Search products"
            value={filters.search}
            onChange={(event) => updateFilter('search', event.target.value)}
          />
        </div>

        <select
          className="select"
          aria-label="Filter by category"
          value={filters.category}
          onChange={(event) => updateFilter('category', event.target.value)}
        >
          <option value="">All categories</option>
          {categories.map((category) => (
            <option key={category} value={category}>
              {category}
            </option>
          ))}
        </select>

        <select
          className="select"
          aria-label="Filter by stock level"
          value={filters.stockStatus}
          onChange={(event) => updateFilter('stockStatus', event.target.value)}
        >
          <option value="all">All stock levels</option>
          <option value="ok">In stock</option>
          <option value="low">Low stock</option>
          <option value="out">Out of stock</option>
        </select>

        <select
          className="select"
          aria-label="Sort products"
          value={filters.sort}
          onChange={(event) => updateFilter('sort', event.target.value)}
        >
          {SORT_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      <section className="card card-table">
        {error ? (
          <div className="state-block">
            <h3>Could not load products</h3>
            <p>{error}</p>
            <button type="button" className="btn btn-outline" onClick={loadProducts}>
              Try again
            </button>
          </div>
        ) : loading ? (
          <div className="page-loader">
            <span className="spinner" aria-hidden="true" />
            Loading products…
          </div>
        ) : products.length === 0 ? (
          noProductsAtAll ? (
            <div className="state-block">
              <span className="state-icon">
                <IconBox size={26} />
              </span>
              <h3>No products yet</h3>
              <p>Add your first product to start tracking stock, value and low-stock warnings.</p>
              <button type="button" className="btn btn-primary" onClick={openCreate}>
                <IconPlus size={17} />
                <span>Add product</span>
              </button>
            </div>
          ) : (
            <div className="state-block">
              <span className="state-icon">
                <IconSearch size={24} />
              </span>
              <h3>No products match these filters</h3>
              <p>Try a different search or clear the filters to see all products.</p>
              <button type="button" className="btn btn-outline" onClick={clearFilters}>
                Clear filters
              </button>
            </div>
          )
        ) : (
          <div className="table-wrap">
            <table className="table table-products">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Category</th>
                  <th>Stock</th>
                  <th className="num">Cost</th>
                  <th className="num">Selling</th>
                  <th className="num">Stock value</th>
                  <th>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {products.map((product) => (
                  <tr key={product.id}>
                    <td>
                      <div className="cell-main">
                        <span className="cell-title">{product.name}</span>
                        <span className="cell-sub">
                          {product.sku}
                          {product.supplier ? ` · ${product.supplier}` : ''}
                        </span>
                      </div>
                    </td>
                    <td>{product.category}</td>
                    <td>
                      <div className="stock-cell">
                        <StatusPill status={product.stockStatus} />
                        <span className="cell-sub">
                          {formatQty(product.quantity, product.unit)} · reorder at{' '}
                          {formatNumber(product.reorderLevel)}
                        </span>
                      </div>
                    </td>
                    <td className="num">{formatMoney(product.costPrice)}</td>
                    <td className="num">{formatMoney(product.sellingPrice)}</td>
                    <td className="num">{formatMoney(product.stockValue)}</td>
                    <td>
                      <div className="row-actions">
                        <button
                          type="button"
                          className="icon-btn"
                          title="Add or remove stock"
                          aria-label={`Update stock for ${product.name}`}
                          onClick={() => setStockProduct(product)}
                        >
                          <IconSwap size={18} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          title="Edit product"
                          aria-label={`Edit ${product.name}`}
                          onClick={() => openEdit(product)}
                        >
                          <IconEdit size={18} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn icon-btn-danger"
                          title="Delete product"
                          aria-label={`Delete ${product.name}`}
                          onClick={() => setDeleting(product)}
                        >
                          <IconTrash size={18} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {formOpen && (
        <ProductFormModal
          product={editing}
          categories={categories}
          onClose={closeForm}
          onDone={handleSaved}
        />
      )}

      {stockProduct && (
        <StockModal
          key={stockProduct.id}
          product={stockProduct}
          onClose={() => setStockProduct(null)}
          onDone={handleStockDone}
        />
      )}

      {deleting && (
        <ConfirmDialog
          title="Delete product?"
          message={`"${deleting.name}" (${deleting.sku}) and its stock history will be removed. This cannot be undone.`}
          confirmLabel="Delete product"
          busyLabel="Deleting…"
          busy={deleteBusy}
          onCancel={() => setDeleting(null)}
          onConfirm={handleDelete}
        />
      )}
    </div>
  );
}
