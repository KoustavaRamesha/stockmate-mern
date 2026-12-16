import { Product } from '../models/Product.js';
import { Movement } from '../models/Movement.js';
import { AppError } from '../utils/AppError.js';
import { presentProduct } from '../utils/present.js';

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function duplicateSkuError() {
  return new AppError(409, 'You already have a product with this SKU.', {
    sku: 'This SKU is already in use.',
  });
}

export async function createProduct(ownerId, data) {
  const { quantity = 0, ...fields } = data;
  let product;
  try {
    product = await Product.create({ ...fields, quantity, owner: ownerId });
  } catch (err) {
    if (err?.code === 11000) throw duplicateSkuError();
    throw err;
  }

  // Opening stock is recorded as a movement so the history starts from day one.
  if (quantity > 0) {
    await Movement.create({
      owner: ownerId,
      product: product._id,
      type: 'in',
      quantity,
      delta: quantity,
      balanceAfter: quantity,
      note: 'Opening stock',
    });
  }

  return product;
}

export async function updateProduct(ownerId, productId, data) {
  try {
    const product = await Product.findOneAndUpdate(
      { _id: productId, owner: ownerId },
      { $set: data },
      { returnDocument: 'after', runValidators: true },
    );
    if (!product) throw new AppError(404, 'Product not found.');
    return product;
  } catch (err) {
    if (err?.code === 11000) throw duplicateSkuError();
    throw err;
  }
}

export async function deleteProduct(ownerId, productId) {
  const product = await Product.findOneAndDelete({ _id: productId, owner: ownerId });
  if (!product) throw new AppError(404, 'Product not found.');
  // Remove the stock history of this product too, so no orphan records remain.
  await Movement.deleteMany({ owner: ownerId, product: product._id });
}

export async function getProduct(ownerId, productId) {
  const product = await Product.findOne({ _id: productId, owner: ownerId });
  if (!product) throw new AppError(404, 'Product not found.');
  return product;
}

export async function listCategories(ownerId) {
  const categories = await Product.distinct('category', { owner: ownerId });
  return categories.sort((a, b) => a.localeCompare(b));
}

const SORT_KEYS = {
  name: (product) => product.name.toLowerCase(),
  quantity: (product) => product.quantity,
  value: (product) => product.stockValue,
  updatedAt: (product) => product.updatedAt,
  createdAt: (product) => product.createdAt,
};

/**
 * List products for one owner with search, category and stock status filters.
 * The catalogue of a small shop is small, so derived filters (stock status)
 * and sorting run in memory after the owner-scoped query. See README limitations.
 */
export async function listProducts(ownerId, query) {
  const { search = '', category, stockStatus = 'all', sort = '-updatedAt' } = query;

  const filter = { owner: ownerId };
  if (category) filter.category = new RegExp(`^${escapeRegex(category)}$`, 'i');
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: pattern }, { sku: pattern }, { supplier: pattern }];
  }

  const docs = await Product.find(filter);
  let products = docs.map(presentProduct);

  if (stockStatus !== 'all') {
    products = products.filter((product) => product.stockStatus === stockStatus);
  }

  const descending = sort.startsWith('-');
  const key = descending ? sort.slice(1) : sort;
  const valueOf = SORT_KEYS[key] ?? SORT_KEYS.updatedAt;

  products.sort((a, b) => {
    const left = valueOf(a);
    const right = valueOf(b);
    return typeof left === 'string' ? left.localeCompare(right) : left - right;
  });
  if (descending) products.reverse();

  return products;
}
