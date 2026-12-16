import { Product } from '../models/Product.js';
import { Movement } from '../models/Movement.js';
import { presentMovement, presentProduct, round2 } from '../utils/present.js';

export async function getSummary(ownerId) {
  const docs = await Product.find({ owner: ownerId });
  const products = docs.map(presentProduct);

  const categoryMap = new Map();
  let units = 0;
  let costValue = 0;
  let retailValue = 0;
  let lowStockCount = 0;
  let outOfStockCount = 0;

  for (const product of products) {
    units += product.quantity;
    costValue += product.stockValue;
    retailValue += product.stockValueRetail;
    if (product.stockStatus === 'low') lowStockCount += 1;
    if (product.stockStatus === 'out') outOfStockCount += 1;

    const entry = categoryMap.get(product.category) || {
      category: product.category,
      products: 0,
      units: 0,
      costValue: 0,
    };
    entry.products += 1;
    entry.units += product.quantity;
    entry.costValue += product.stockValue;
    categoryMap.set(product.category, entry);
  }

  const lowStock = products
    .filter((product) => product.stockStatus !== 'ok')
    .sort((a, b) => a.quantity - b.quantity || a.name.localeCompare(b.name))
    .slice(0, 8);

  const categories = [...categoryMap.values()]
    .map((entry) => ({ ...entry, units: round2(entry.units), costValue: round2(entry.costValue) }))
    .sort((a, b) => b.costValue - a.costValue || a.category.localeCompare(b.category));

  const recentDocs = await Movement.find({ owner: ownerId })
    .sort({ createdAt: -1, _id: -1 })
    .limit(6)
    .populate('product', 'name sku unit');

  return {
    totals: {
      products: products.length,
      units: round2(units),
      costValue: round2(costValue),
      retailValue: round2(retailValue),
      lowStock: lowStockCount,
      outOfStock: outOfStockCount,
    },
    lowStock,
    categories,
    recentMovements: recentDocs.map(presentMovement),
  };
}
