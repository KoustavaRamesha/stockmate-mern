/**
 * Demo data for StockMate.
 *
 * Usage: npm run seed
 * Creates (or resets) the demo account and its products + stock history:
 *   email:    demo@stockmate.test
 *   password: demo1234
 */
import bcrypt from 'bcryptjs';
import { connectDb, disconnectDb } from '../config/db.js';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { Product } from '../models/Product.js';
import { Movement } from '../models/Movement.js';
import { recordMovement } from '../services/stock.service.js';

export const DEMO_EMAIL = 'demo@stockmate.test';
export const DEMO_PASSWORD = 'demo1234';

// "moves" starts from zero stock. Each item is applied with the same service
// the API uses, so the history and balances are real.
const DEMO_PRODUCTS = [
  {
    name: 'Basmati Rice', sku: 'GRN-001', category: 'Grains', unit: 'kg',
    costPrice: 82, sellingPrice: 110, reorderLevel: 10, supplier: 'Kumar Traders',
    moves: [
      { type: 'in', quantity: 40, note: 'Opening stock' },
      { type: 'out', quantity: 6, note: 'Counter sales' },
      { type: 'in', quantity: 20, note: 'Delivery from supplier' },
      { type: 'out', quantity: 6, note: 'Counter sales' },
    ],
  },
  {
    name: 'Toor Dal', sku: 'GRN-002', category: 'Grains', unit: 'kg',
    costPrice: 120, sellingPrice: 150, reorderLevel: 8, supplier: 'Kumar Traders',
    moves: [
      { type: 'in', quantity: 25, note: 'Opening stock' },
      { type: 'out', quantity: 8, note: 'Counter sales' },
    ],
  },
  {
    name: 'Wheat Atta 5kg', sku: 'GRN-003', category: 'Grains', unit: 'pack',
    costPrice: 210, sellingPrice: 265, reorderLevel: 6, supplier: 'Shree Flour Mills',
    moves: [
      { type: 'in', quantity: 14, note: 'Opening stock' },
      { type: 'out', quantity: 9, note: 'Counter sales' },
    ],
  },
  {
    name: 'Sugar', sku: 'GRN-004', category: 'Grains', unit: 'kg',
    costPrice: 42, sellingPrice: 52, reorderLevel: 10, supplier: 'Kumar Traders',
    moves: [
      { type: 'in', quantity: 30, note: 'Opening stock' },
      { type: 'out', quantity: 12, note: 'Counter sales' },
    ],
  },
  {
    name: 'Sunflower Oil 1L', sku: 'OIL-001', category: 'Cooking oil', unit: 'l',
    costPrice: 132, sellingPrice: 160, reorderLevel: 12, supplier: 'Sunrise Distributors',
    moves: [
      { type: 'in', quantity: 30, note: 'Opening stock' },
      { type: 'out', quantity: 9, note: 'Counter sales' },
    ],
  },
  {
    name: 'Tea Powder 500g', sku: 'BEV-001', category: 'Beverages', unit: 'pack',
    costPrice: 190, sellingPrice: 240, reorderLevel: 6, supplier: 'Himalaya Foods',
    moves: [
      { type: 'in', quantity: 12, note: 'Opening stock' },
      { type: 'out', quantity: 4, note: 'Counter sales' },
    ],
  },
  {
    name: 'Instant Coffee 100g', sku: 'BEV-002', category: 'Beverages', unit: 'pcs',
    costPrice: 280, sellingPrice: 350, reorderLevel: 5, supplier: 'Himalaya Foods',
    moves: [
      { type: 'in', quantity: 8, note: 'Opening stock' },
      { type: 'out', quantity: 3, note: 'Counter sales' },
    ],
  },
  {
    name: 'Detergent Powder 1kg', sku: 'HH-001', category: 'Household', unit: 'pack',
    costPrice: 95, sellingPrice: 120, reorderLevel: 8, supplier: 'CleanHome Supplies',
    moves: [
      { type: 'in', quantity: 20, note: 'Opening stock' },
      { type: 'out', quantity: 12, note: 'Counter sales' },
    ],
  },
  {
    name: 'Dish Wash Liquid 500ml', sku: 'HH-002', category: 'Household', unit: 'pcs',
    costPrice: 88, sellingPrice: 115, reorderLevel: 6, supplier: 'CleanHome Supplies',
    moves: [
      { type: 'in', quantity: 15, note: 'Opening stock' },
      { type: 'out', quantity: 15, note: 'Counter sales' },
    ],
  },
  {
    name: 'Bath Soap 125g', sku: 'PC-001', category: 'Personal care', unit: 'pcs',
    costPrice: 28, sellingPrice: 40, reorderLevel: 20, supplier: 'GlowCare Distributors',
    moves: [
      { type: 'in', quantity: 60, note: 'Opening stock' },
      { type: 'out', quantity: 25, note: 'Counter sales' },
    ],
  },
  {
    name: 'Toothpaste 100g', sku: 'PC-002', category: 'Personal care', unit: 'pcs',
    costPrice: 55, sellingPrice: 75, reorderLevel: 10, supplier: 'GlowCare Distributors',
    moves: [
      { type: 'in', quantity: 24, note: 'Opening stock' },
      { type: 'out', quantity: 10, note: 'Counter sales' },
    ],
  },
  {
    name: 'Glucose Biscuits', sku: 'SNK-001', category: 'Snacks', unit: 'pack',
    costPrice: 18, sellingPrice: 25, reorderLevel: 24, supplier: 'SnackPoint Wholesale',
    moves: [
      { type: 'in', quantity: 80, note: 'Opening stock' },
      { type: 'out', quantity: 70, note: 'Counter sales' },
    ],
  },
  {
    name: 'Potato Chips 52g', sku: 'SNK-002', category: 'Snacks', unit: 'pack',
    costPrice: 15, sellingPrice: 20, reorderLevel: 20, supplier: 'SnackPoint Wholesale',
    moves: [
      { type: 'in', quantity: 40, note: 'Opening stock' },
      { type: 'out', quantity: 40, note: 'Counter sales' },
    ],
  },
  {
    name: 'Notebook 200 pages', sku: 'STA-001', category: 'Stationery', unit: 'pcs',
    costPrice: 32, sellingPrice: 45, reorderLevel: 12, supplier: 'City Book Depot',
    moves: [
      { type: 'in', quantity: 30, note: 'Opening stock' },
      { type: 'out', quantity: 8, note: 'Counter sales' },
    ],
  },
];

async function seed() {
  await connectDb(env.mongoUri);

  let demo = await User.findOne({ email: DEMO_EMAIL });
  if (!demo) {
    const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
    demo = await User.create({ name: 'Demo Owner', email: DEMO_EMAIL, passwordHash });
  }

  // Reset only the demo account's data. Other accounts are not touched.
  await Movement.deleteMany({ owner: demo._id });
  await Product.deleteMany({ owner: demo._id });

  const createdMovements = [];

  for (const { moves, ...fields } of DEMO_PRODUCTS) {
    const product = await Product.create({ ...fields, quantity: 0, owner: demo._id });
    for (const move of moves) {
      const { movement } = await recordMovement(demo._id, product._id, move);
      createdMovements.push(movement);
    }
  }

  // Spread the history over the last few days so the timeline looks real.
  // Mongoose treats createdAt as immutable, so use the native collection here.
  const now = Date.now();
  const stepMs = 3 * 60 * 60 * 1000;
  for (let i = 0; i < createdMovements.length; i += 1) {
    const age = (createdMovements.length - i) * stepMs;
    const when = new Date(now - age);
    await Movement.collection.updateOne(
      { _id: createdMovements[i]._id },
      { $set: { createdAt: when, updatedAt: when } },
    );
  }

  console.log(`Seeded ${DEMO_PRODUCTS.length} products and ${createdMovements.length} movements.`);
  console.log(`Demo login: ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
}

seed()
  .catch((err) => {
    console.error('Seed failed:', err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectDb();
  });
