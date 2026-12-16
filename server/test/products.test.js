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

describe('Products API', () => {
  test('all product routes require login', async () => {
    const requests = [
      request(app).get('/api/products'),
      request(app).get('/api/products/categories'),
      request(app).post('/api/products').send({ name: 'X', sku: 'X1' }),
      request(app).get('/api/products/64b7f0c2a1b2c3d4e5f60718'),
    ];
    for (const res of await Promise.all(requests)) {
      assert.equal(res.status, 401);
    }
  });

  test('POST /api/products creates a product with defaults and derived fields', async () => {
    const res = await request(app)
      .post('/api/products')
      .set('Authorization', owner.auth)
      .send({ name: '  Basmati Rice ', sku: 'rice-1' });

    assert.equal(res.status, 201);
    const product = res.body.product;
    assert.ok(product.id);
    assert.equal(product.name, 'Basmati Rice');
    assert.equal(product.sku, 'RICE-1');
    assert.equal(product.category, 'General');
    assert.equal(product.unit, 'pcs');
    assert.equal(product.costPrice, 0);
    assert.equal(product.sellingPrice, 0);
    assert.equal(product.quantity, 0);
    assert.equal(product.reorderLevel, 5);
    assert.equal(product.stockStatus, 'out');
    assert.equal(product.stockValue, 0);
    assert.equal(product.owner, undefined);

    const list = await request(app).get('/api/products').set('Authorization', owner.auth);
    assert.equal(list.body.total, 1);
    assert.equal(list.body.products[0].id, product.id);
  });

  test('opening stock is recorded as an "in" movement', async () => {
    const product = await createProductAs(app, owner.auth, { quantity: 20 });

    assert.equal(product.quantity, 20);
    assert.equal(product.stockStatus, 'ok');
    assert.equal(product.stockValue, 1600);
    assert.equal(product.stockValueRetail, 2200);

    const res = await request(app)
      .get(`/api/movements?product=${product.id}`)
      .set('Authorization', owner.auth);

    assert.equal(res.status, 200);
    assert.equal(res.body.movements.length, 1);
    const movement = res.body.movements[0];
    assert.equal(movement.type, 'in');
    assert.equal(movement.quantity, 20);
    assert.equal(movement.delta, 20);
    assert.equal(movement.balanceAfter, 20);
    assert.equal(movement.note, 'Opening stock');
    assert.equal(movement.product.id, product.id);
  });

  test('stock status is derived from quantity and reorder level', async () => {
    const ok = await createProductAs(app, owner.auth, { sku: 'OK-1', quantity: 10, reorderLevel: 5 });
    const low = await createProductAs(app, owner.auth, { sku: 'LOW-1', quantity: 5, reorderLevel: 5 });
    const out = await createProductAs(app, owner.auth, { sku: 'OUT-1', quantity: 0, reorderLevel: 5 });

    assert.equal(ok.stockStatus, 'ok');
    assert.equal(low.stockStatus, 'low');
    assert.equal(out.stockStatus, 'out');
  });

  test('SKU is unique per owner, not across owners', async () => {
    await createProductAs(app, owner.auth, { sku: 'rice-1' });

    const duplicate = await request(app)
      .post('/api/products')
      .set('Authorization', owner.auth)
      .send({ name: 'Another Rice', sku: 'RICE-1' });
    assert.equal(duplicate.status, 409);
    assert.ok(duplicate.body.error.fields.sku);

    const other = await registerUser(app, { name: 'Ravi Kumar', email: 'ravi@example.com' });
    const allowed = await request(app)
      .post('/api/products')
      .set('Authorization', other.auth)
      .send({ name: 'Other shop rice', sku: 'RICE-1' });
    assert.equal(allowed.status, 201);
  });

  test('POST /api/products rejects invalid fields with 400 and field messages', async () => {
    const missing = await request(app)
      .post('/api/products')
      .set('Authorization', owner.auth)
      .send({});
    assert.equal(missing.status, 400);
    assert.ok(missing.body.error.fields.name);
    assert.ok(missing.body.error.fields.sku);

    const badValues = await request(app)
      .post('/api/products')
      .set('Authorization', owner.auth)
      .send({
        name: 'Sugar',
        sku: 'SUGAR 1!',
        category: 'Grains',
        unit: 'sack',
        costPrice: -5,
        sellingPrice: '100',
        quantity: -1,
        reorderLevel: -2,
      });
    assert.equal(badValues.status, 400);
    const fields = badValues.body.error.fields;
    assert.ok(fields.sku);
    assert.ok(fields.unit);
    assert.ok(fields.costPrice);
    assert.ok(fields.sellingPrice);
    assert.ok(fields.quantity);
    assert.ok(fields.reorderLevel);
  });

  test('GET /api/products supports search, category, stock status and sorting', async () => {
    await createProductAs(app, owner.auth, { name: 'Basmati Rice', sku: 'GRN-1', category: 'Grains', quantity: 30, costPrice: 80, reorderLevel: 5 });
    await createProductAs(app, owner.auth, { name: 'Wheat Atta', sku: 'GRN-2', category: 'Grains', quantity: 3, costPrice: 200, reorderLevel: 5 });
    await createProductAs(app, owner.auth, { name: 'Green Tea', sku: 'BEV-1', category: 'Beverages', quantity: 8, costPrice: 150, supplier: 'Himalaya Foods', reorderLevel: 5 });
    await createProductAs(app, owner.auth, { name: 'Coffee', sku: 'BEV-2', category: 'Beverages', quantity: 0, costPrice: 300, reorderLevel: 5 });

    const names = (res) => res.body.products.map((product) => product.name);
    const get = (query) => request(app).get(`/api/products${query}`).set('Authorization', owner.auth);

    const byName = await get('?search=rice');
    assert.deepEqual(names(byName), ['Basmati Rice']);

    const bySku = await get('?search=BEV');
    assert.equal(bySku.body.total, 2);

    const bySupplier = await get('?search=himalaya');
    assert.deepEqual(names(bySupplier), ['Green Tea']);

    const byCategory = await get('?category=grains');
    assert.equal(byCategory.body.total, 2);

    const lowOnly = await get('?stockStatus=low');
    assert.deepEqual(names(lowOnly), ['Wheat Atta']);

    const outOnly = await get('?stockStatus=out');
    assert.deepEqual(names(outOnly), ['Coffee']);

    const byQuantityAsc = await get('?sort=quantity');
    assert.deepEqual(names(byQuantityAsc), ['Coffee', 'Wheat Atta', 'Green Tea', 'Basmati Rice']);

    const byQuantityDesc = await get('?sort=-quantity');
    assert.deepEqual(names(byQuantityDesc), ['Basmati Rice', 'Green Tea', 'Wheat Atta', 'Coffee']);

    const byValueDesc = await get('?sort=-value');
    // Values: Basmati 2400, Wheat 600, Coffee 0, Green Tea 1200
    assert.deepEqual(names(byValueDesc), ['Basmati Rice', 'Green Tea', 'Wheat Atta', 'Coffee']);

    const byNameAsc = await get('?sort=name');
    assert.deepEqual(names(byNameAsc), ['Basmati Rice', 'Coffee', 'Green Tea', 'Wheat Atta']);

    const noMatch = await get('?search=does-not-exist');
    assert.equal(noMatch.body.total, 0);
    assert.deepEqual(noMatch.body.products, []);

    const badStatus = await get('?stockStatus=broken');
    assert.equal(badStatus.status, 400);
  });

  test('search treats regex characters as plain text', async () => {
    await createProductAs(app, owner.auth, { name: 'Basmati Rice', sku: 'GRN-1' });

    const res = await request(app)
      .get('/api/products?search=.*')
      .set('Authorization', owner.auth);

    assert.equal(res.status, 200);
    assert.equal(res.body.total, 0);
  });

  test('GET /api/products/:id returns one product, 400 on bad id, 404 when missing', async () => {
    const product = await createProductAs(app, owner.auth);

    const found = await request(app)
      .get(`/api/products/${product.id}`)
      .set('Authorization', owner.auth);
    assert.equal(found.status, 200);
    assert.equal(found.body.product.id, product.id);

    const badId = await request(app)
      .get('/api/products/not-an-id')
      .set('Authorization', owner.auth);
    assert.equal(badId.status, 400);
    assert.match(badId.body.error.message, /Invalid id/i);

    const missing = await request(app)
      .get('/api/products/64b7f0c2a1b2c3d4e5f60718')
      .set('Authorization', owner.auth);
    assert.equal(missing.status, 404);
    assert.equal(missing.body.error.message, 'Product not found.');
  });

  test('PATCH /api/products/:id updates fields and keeps SKU rules', async () => {
    const product = await createProductAs(app, owner.auth, { sku: 'RICE-1' });
    await createProductAs(app, owner.auth, { name: 'Sugar', sku: 'SUGAR-1', quantity: 5 });

    const renamed = await request(app)
      .patch(`/api/products/${product.id}`)
      .set('Authorization', owner.auth)
      .send({ name: 'Premium Basmati Rice', sellingPrice: 125, sku: 'rice-1' });
    assert.equal(renamed.status, 200);
    assert.equal(renamed.body.product.name, 'Premium Basmati Rice');
    assert.equal(renamed.body.product.sellingPrice, 125);
    assert.equal(renamed.body.product.sku, 'RICE-1');

    const duplicate = await request(app)
      .patch(`/api/products/${product.id}`)
      .set('Authorization', owner.auth)
      .send({ sku: 'SUGAR-1' });
    assert.equal(duplicate.status, 409);
    assert.ok(duplicate.body.error.fields.sku);

    const invalid = await request(app)
      .patch(`/api/products/${product.id}`)
      .set('Authorization', owner.auth)
      .send({ costPrice: -10 });
    assert.equal(invalid.status, 400);
    assert.ok(invalid.body.error.fields.costPrice);

    // Quantity is not changed through PATCH. Stock changes use movements.
    const quantityPatch = await request(app)
      .patch(`/api/products/${product.id}`)
      .set('Authorization', owner.auth)
      .send({ quantity: 999 });
    assert.equal(quantityPatch.status, 400);

    const unchanged = await request(app)
      .get(`/api/products/${product.id}`)
      .set('Authorization', owner.auth);
    assert.equal(unchanged.body.product.quantity, 20);
  });

  test('DELETE /api/products/:id removes the product and its stock history', async () => {
    const product = await createProductAs(app, owner.auth, { quantity: 10 });
    const { Movement } = await import('../src/models/Movement.js');
    assert.equal(await Movement.countDocuments({ product: product.id }), 1);

    const res = await request(app)
      .delete(`/api/products/${product.id}`)
      .set('Authorization', owner.auth);
    assert.equal(res.status, 204);
    assert.equal(res.text, '');

    const again = await request(app)
      .delete(`/api/products/${product.id}`)
      .set('Authorization', owner.auth);
    assert.equal(again.status, 404);

    assert.equal(await Movement.countDocuments({ product: product.id }), 0);
    const movements = await request(app).get('/api/movements').set('Authorization', owner.auth);
    assert.equal(movements.body.movements.length, 0);
  });

  test('GET /api/products/categories returns sorted distinct categories for the owner only', async () => {
    await createProductAs(app, owner.auth, { sku: 'A-1', category: 'Snacks' });
    await createProductAs(app, owner.auth, { sku: 'A-2', category: 'Beverages' });
    await createProductAs(app, owner.auth, { sku: 'A-3', category: 'Snacks' });

    const other = await registerUser(app, { name: 'Ravi Kumar', email: 'ravi@example.com' });
    await createProductAs(app, other.auth, { sku: 'B-1', category: 'Stationery' });

    const res = await request(app).get('/api/products/categories').set('Authorization', owner.auth);
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.categories, ['Beverages', 'Snacks']);
  });

  test('one owner cannot read, change or delete another owner product', async () => {
    const product = await createProductAs(app, owner.auth, { quantity: 15 });
    const other = await registerUser(app, { name: 'Ravi Kumar', email: 'ravi@example.com' });

    const list = await request(app).get('/api/products').set('Authorization', other.auth);
    assert.equal(list.body.total, 0);

    const read = await request(app).get(`/api/products/${product.id}`).set('Authorization', other.auth);
    assert.equal(read.status, 404);

    const patch = await request(app)
      .patch(`/api/products/${product.id}`)
      .set('Authorization', other.auth)
      .send({ name: 'Hijacked' });
    assert.equal(patch.status, 404);

    const del = await request(app).delete(`/api/products/${product.id}`).set('Authorization', other.auth);
    assert.equal(del.status, 404);

    const stock = await request(app)
      .post(`/api/products/${product.id}/movements`)
      .set('Authorization', other.auth)
      .send({ type: 'in', quantity: 5 });
    assert.equal(stock.status, 404);

    const fromOwner = await request(app).get(`/api/products/${product.id}`).set('Authorization', owner.auth);
    assert.equal(fromOwner.status, 200);
    assert.equal(fromOwner.body.product.name, 'Basmati Rice');
    assert.equal(fromOwner.body.product.quantity, 15);
  });
});
