import { Product } from '../models/Product.js';
import { Movement } from '../models/Movement.js';
import { AppError } from '../utils/AppError.js';
import { presentMovement, round2 } from '../utils/present.js';

/**
 * Change the stock of a product and write one movement record.
 *
 * Concurrency: "in" and "out" use one atomic findOneAndUpdate with a condition
 * on quantity, so two requests can never push stock below zero. If writing the
 * movement fails, the stock change is rolled back to keep both in sync.
 */
export async function recordMovement(ownerId, productId, { type, quantity, note = '' }) {
  let product;
  let delta;
  let previousQuantity;

  if (type === 'in') {
    product = await Product.findOneAndUpdate(
      { _id: productId, owner: ownerId },
      { $inc: { quantity } },
      { returnDocument: 'after' },
    );
    if (!product) throw new AppError(404, 'Product not found.');
    delta = quantity;
  } else if (type === 'out') {
    product = await Product.findOneAndUpdate(
      { _id: productId, owner: ownerId, quantity: { $gte: quantity } },
      { $inc: { quantity: -quantity } },
      { returnDocument: 'after' },
    );
    if (!product) {
      const existing = await Product.findOne({ _id: productId, owner: ownerId }).select('quantity unit');
      if (!existing) throw new AppError(404, 'Product not found.');
      throw new AppError(
        409,
        `Not enough stock. Only ${round2(existing.quantity)} ${existing.unit} available.`,
        { quantity: `Enter ${round2(existing.quantity)} or less.` },
      );
    }
    delta = -quantity;
  } else {
    // adjust: set the stock to a counted value
    const current = await Product.findOne({ _id: productId, owner: ownerId });
    if (!current) throw new AppError(404, 'Product not found.');
    previousQuantity = current.quantity;
    product = await Product.findOneAndUpdate(
      { _id: productId, owner: ownerId },
      { $set: { quantity } },
      { returnDocument: 'after', runValidators: true },
    );
    if (!product) throw new AppError(404, 'Product not found.');
    delta = round2(quantity - previousQuantity);
  }

  try {
    const movement = await Movement.create({
      owner: ownerId,
      product: product._id,
      type,
      quantity,
      delta,
      balanceAfter: product.quantity,
      note,
    });
    return { product, movement };
  } catch (err) {
    // Roll back the stock change if the history record could not be saved.
    if (type === 'in') {
      await Product.updateOne({ _id: product._id }, { $inc: { quantity: -quantity } });
    } else if (type === 'out') {
      await Product.updateOne({ _id: product._id }, { $inc: { quantity } });
    } else if (previousQuantity !== undefined) {
      await Product.updateOne({ _id: product._id }, { $set: { quantity: previousQuantity } });
    }
    throw err;
  }
}

export async function listMovements(ownerId, { product, type, limit = 20 }) {
  const filter = { owner: ownerId };
  if (product) filter.product = product;
  if (type) filter.type = type;

  const docs = await Movement.find(filter)
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit)
    .populate('product', 'name sku unit');

  return docs.map(presentMovement);
}
