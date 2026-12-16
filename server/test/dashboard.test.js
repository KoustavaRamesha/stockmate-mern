import { after, before, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import {
  clearTestDb,
  createProductAs,
  registerUser,
  startTestDb,
  stopTestDb,
} from './helpers.js';

let app;
let owner;

before(async () => {
  app = await startTestDb();
});
beforeEach(async () => {
  await clearTestDb();
  owner = await registerUser(app);
});
after(stopTestDb);

const getSummary = (auth) => request(app).get('/api/dashboard/summary').set('Authorization', auth);

describe('Dashboard API', () => {
  test('requires login', async () => {
    const res = await request(app).get('/api/dashboard/summary');
    assert.equal(res.status, 401);
  });

  test('returns zero totals for a new account', async () => {
    const res = await getSummary(owner.auth);

    assert.equal(res.status, 200);
    assert.deepEqual(res.body.summary.totals, {
      products: 0,
      units: 0,
      costValue: 0,
      retailValue: 0,
      lowStock: 0,
      outOfStock: 0,
    });
    assert.deepEqual(res.body.summary.lowStock, []);
    assert.deepEqual(res.body.summary.categories, []);
    assert.deepEqual(res.body.summary.recentMovements, []);
  });

  test('totals, low stock list, categories and recent movements are correct', async () => {
    // Rice: 10 kg @ cost 80 / sell 110, reorder 5  -> ok, value 800, units 10
    const rice = await createProductAs(app, owner.auth, {
      name: 'Basmati Rice', sku: 'GRN-1', category: 'Grains', unit: 'kg',
      costPrice: 80, sellingPrice: 110, quantity: 10, reorderLevel: 5,
    });
    // Sugar: 2 kg @ cost 40 / sell 50, reorder 5     -> low, value 80, units 2
    const sugar = await createProductAs(app, owner.auth, {
      name: 'Sugar', sku: 'GRN-2', category: 'Grains', unit: 'kg',
      costPrice: 40, sellingPrice: 50, quantity: 2, reorderLevel: 5,
    });
    // Soap: 4 pcs @ cost 25 / sell 40, reorder 4     -> low, value 100, units 4
    await createProductAs(app, owner.auth, {
      name: 'Soap', sku: 'PC-1', category: 'Personal care', unit: 'pcs',
      costPrice: 25, sellingPrice: 40, quantity: 4, reorderLevel: 4,
    });
    // Coffee: 0 pcs @ cost 300 / sell 380, reorder 5  -> out, value 0, units 0
    const coffee = await createProductAs(app, owner.auth, {
      name: 'Coffee', sku: 'BEV-1', category: 'Beverages', unit: 'pcs',
      costPrice: 300, sellingPrice: 380, quantity: 0, reorderLevel: 5,
    });

    // Rice: out 3 -> 7 kg. Coffee: in 6 -> 6 pcs (ok).
    await request(app)
      .post(`/api/products/${rice.id}/movements`)
      .set('Authorization', owner.auth)
      .send({ type: 'out', quantity: 3, note: 'Counter sales' })
      .expect(201);
    await request(app)
      .post(`/api/products/${coffee.id}/movements`)
      .set('Authorization', owner.auth)
      .send({ type: 'in', quantity: 6, note: 'Restock' })
      .expect(201);
    await request(app)
      .post(`/api/products/${sugar.id}/movements`)
      .set('Authorization', owner.auth)
      .send({ type: 'out', quantity: 1, note: 'Counter sales' })
      .expect(201);

    const res = await getSummary(owner.auth);
    assert.equal(res.status, 200);
    const { totals, lowStock, categories, recentMovements } = res.body.summary;

    // Units: rice 7 + sugar 1 + soap 4 + coffee 6 = 18
    // Cost value: 560 + 40 + 100 + 1800 = 2500
    // Retail value: 770 + 50 + 160 + 2280 = 3260
    assert.deepEqual(totals, {
      products: 4,
      units: 18,
      costValue: 2500,
      retailValue: 3260,
      lowStock: 2,
      outOfStock: 0,
    });

    // Low stock list: lowest quantity first, both under/at reorder level
    assert.deepEqual(lowStock.map((product) => product.name), ['Sugar', 'Soap']);
    assert.deepEqual(lowStock.map((product) => product.stockStatus), ['low', 'low']);

    // Categories sorted by stock value: Beverages 1800, Grains 600, Personal care 100
    assert.deepEqual(categories.map((category) => category.category), [
      'Beverages',
      'Grains',
      'Personal care',
    ]);
    const grains = categories.find((category) => category.category === 'Grains');
    assert.deepEqual(grains, { category: 'Grains', products: 2, units: 8, costValue: 600 });

    // Newest movement first. Six movements exist (4 opening stock + 2 new), so
    // all of them fit in the list of 6. The three newest are checked by note,
    // and older opening-stock records have the same note.
    assert.equal(recentMovements.length, 6);
    assert.deepEqual(recentMovements.slice(0, 3).map((movement) => movement.note), [
      'Counter sales',
      'Restock',
      'Counter sales',
    ]);
    assert.ok(recentMovements.slice(3).every((movement) => movement.note === 'Opening stock'));
    assert.equal(recentMovements[1].product.name, 'Coffee');
    assert.equal(recentMovements[1].product.sku, 'BEV-1');
    assert.equal(recentMovements[1].delta, 6);
  });

  test('low stock list is limited to 8 products and includes out-of-stock items', async () => {
    for (let i = 1; i <= 10; i += 1) {
      await createProductAs(app, owner.auth, {
        name: `Item ${String(i).padStart(2, '0')}`,
        sku: `LOW-${i}`,
        quantity: i === 1 ? 0 : i,
        reorderLevel: 10,
      });
    }

    const res = await getSummary(owner.auth);
    const { totals, lowStock } = res.body.summary;

    assert.equal(totals.lowStock, 9);
    assert.equal(totals.outOfStock, 1);
    assert.equal(lowStock.length, 8);
    assert.equal(lowStock[0].name, 'Item 01');
    assert.equal(lowStock[0].stockStatus, 'out');
    assert.equal(lowStock[7].name, 'Item 08');
  });

  test('each owner sees only their own data', async () => {
    await createProductAs(app, owner.auth, { quantity: 10 });
    const other = await registerUser(app, { name: 'Ravi Kumar', email: 'ravi@example.com' });

    const mine = await getSummary(owner.auth);
    const theirs = await getSummary(other.auth);

    assert.equal(mine.body.summary.totals.products, 1);
    assert.equal(theirs.body.summary.totals.products, 0);
    assert.equal(theirs.body.summary.totals.units, 0);
  });
});
