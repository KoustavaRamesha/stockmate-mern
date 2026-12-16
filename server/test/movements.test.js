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

const addMovement = (auth, productId, body) =>
  request(app).post(`/api/products/${productId}/movements`).set('Authorization', auth).send(body);

const getProduct = async (auth, productId) => {
  const res = await request(app).get(`/api/products/${productId}`).set('Authorization', auth);
  return res.body.product;
};

describe('Stock movements API', () => {
  test('stock in increases stock and logs the balance after', async () => {
    const product = await createProductAs(app, owner.auth, { quantity: 20 });

    const res = await addMovement(owner.auth, product.id, {
      type: 'in',
      quantity: 15,
      note: 'Weekly delivery',
    });

    assert.equal(res.status, 201);
    assert.equal(res.body.product.quantity, 35);
    assert.equal(res.body.movement.type, 'in');
    assert.equal(res.body.movement.quantity, 15);
    assert.equal(res.body.movement.delta, 15);
    assert.equal(res.body.movement.balanceAfter, 35);
    assert.equal(res.body.movement.note, 'Weekly delivery');
    assert.equal((await getProduct(owner.auth, product.id)).quantity, 35);
  });

  test('stock out decreases stock and logs a negative delta', async () => {
    const product = await createProductAs(app, owner.auth, { quantity: 20 });

    const res = await addMovement(owner.auth, product.id, {
      type: 'out',
      quantity: 8,
      note: 'Counter sales',
    });

    assert.equal(res.status, 201);
    assert.equal(res.body.product.quantity, 12);
    assert.equal(res.body.movement.delta, -8);
    assert.equal(res.body.movement.balanceAfter, 12);
    assert.equal((await getProduct(owner.auth, product.id)).quantity, 12);
  });

  test('stock out more than available returns 409 and changes nothing', async () => {
    const product = await createProductAs(app, owner.auth, { quantity: 6 });
    const { Movement } = await import('../src/models/Movement.js');
    const before = await Movement.countDocuments({});

    const res = await addMovement(owner.auth, product.id, { type: 'out', quantity: 10 });

    assert.equal(res.status, 409);
    assert.match(res.body.error.message, /Not enough stock/i);
    assert.match(res.body.error.message, /6 kg/);
    assert.ok(res.body.error.fields.quantity);
    assert.equal((await getProduct(owner.auth, product.id)).quantity, 6);
    assert.equal(await Movement.countDocuments({}), before);
  });

  test('stock out of the exact available quantity reaches zero and status "out"', async () => {
    const product = await createProductAs(app, owner.auth, { quantity: 6 });

    const res = await addMovement(owner.auth, product.id, { type: 'out', quantity: 6 });

    assert.equal(res.status, 201);
    assert.equal(res.body.product.quantity, 0);
    assert.equal(res.body.product.stockStatus, 'out');
    assert.equal(res.body.movement.balanceAfter, 0);
  });

  test('adjust sets stock to the counted value and logs the signed difference', async () => {
    const product = await createProductAs(app, owner.auth, { quantity: 20 });

    const down = await addMovement(owner.auth, product.id, {
      type: 'adjust',
      quantity: 17,
      note: 'Monthly stock count',
    });
    assert.equal(down.status, 201);
    assert.equal(down.body.product.quantity, 17);
    assert.equal(down.body.movement.delta, -3);
    assert.equal(down.body.movement.balanceAfter, 17);

    const up = await addMovement(owner.auth, product.id, { type: 'adjust', quantity: 25 });
    assert.equal(up.status, 201);
    assert.equal(up.body.product.quantity, 25);
    assert.equal(up.body.movement.delta, 8);

    const zero = await addMovement(owner.auth, product.id, { type: 'adjust', quantity: 0 });
    assert.equal(zero.status, 201);
    assert.equal(zero.body.product.stockStatus, 'out');
    assert.equal(zero.body.movement.delta, -25);
  });

  test('rejects invalid movement input with 400', async () => {
    const product = await createProductAs(app, owner.auth, { quantity: 10 });

    const cases = [
      [{ type: 'in', quantity: 0 }, 'quantity'],
      [{ type: 'out', quantity: 0 }, 'quantity'],
      [{ type: 'in', quantity: -5 }, 'quantity'],
      [{ type: 'adjust', quantity: -1 }, 'quantity'],
      [{ type: 'in', quantity: 'ten' }, 'quantity'],
      [{ type: 'transfer', quantity: 5 }, 'type'],
      [{ type: 'in' }, 'quantity'],
    ];

    for (const [body, field] of cases) {
      const res = await addMovement(owner.auth, product.id, body);
      assert.equal(res.status, 400, `expected 400 for ${JSON.stringify(body)}`);
      assert.ok(res.body.error.fields[field], `expected field error for ${field}`);
    }

    const tooLongNote = await addMovement(owner.auth, product.id, {
      type: 'in',
      quantity: 1,
      note: 'x'.repeat(201),
    });
    assert.equal(tooLongNote.status, 400);
    assert.ok(tooLongNote.body.error.fields.note);

    assert.equal((await getProduct(owner.auth, product.id)).quantity, 10);
  });

  test('movement on a missing product returns 404', async () => {
    const res = await addMovement(owner.auth, '64b7f0c2a1b2c3d4e5f60718', {
      type: 'in',
      quantity: 5,
    });
    assert.equal(res.status, 404);
    assert.equal(res.body.error.message, 'Product not found.');
  });

  test('two owners cannot see or change each other movements', async () => {
    const product = await createProductAs(app, owner.auth, { quantity: 10 });
    await addMovement(owner.auth, product.id, { type: 'out', quantity: 2 });

    const other = await registerUser(app, { name: 'Ravi Kumar', email: 'ravi@example.com' });
    const otherList = await request(app).get('/api/movements').set('Authorization', other.auth);
    assert.equal(otherList.status, 200);
    assert.equal(otherList.body.movements.length, 0);

    const hijack = await addMovement(other.auth, product.id, { type: 'in', quantity: 100 });
    assert.equal(hijack.status, 404);
    assert.equal((await getProduct(owner.auth, product.id)).quantity, 8);
  });

  test('GET /api/movements lists newest first, filters and honours limit', async () => {
    const rice = await createProductAs(app, owner.auth, { name: 'Rice', sku: 'R-1', quantity: 0 });
    const tea = await createProductAs(app, owner.auth, { name: 'Tea', sku: 'T-1', quantity: 0 });

    await addMovement(owner.auth, rice.id, { type: 'in', quantity: 10, note: 'first' });
    await addMovement(owner.auth, tea.id, { type: 'in', quantity: 5, note: 'second' });
    await addMovement(owner.auth, rice.id, { type: 'out', quantity: 3, note: 'third' });
    await addMovement(owner.auth, rice.id, { type: 'adjust', quantity: 6, note: 'fourth' });

    const all = await request(app).get('/api/movements').set('Authorization', owner.auth);
    assert.equal(all.status, 200);
    assert.equal(all.body.movements.length, 4);
    assert.deepEqual(
      all.body.movements.map((movement) => movement.note),
      ['fourth', 'third', 'second', 'first'],
    );

    const forRice = await request(app)
      .get(`/api/movements?product=${rice.id}`)
      .set('Authorization', owner.auth);
    assert.equal(forRice.body.movements.length, 3);
    assert.ok(forRice.body.movements.every((movement) => movement.product.name === 'Rice'));

    const onlyIn = await request(app)
      .get('/api/movements?type=in')
      .set('Authorization', owner.auth);
    assert.equal(onlyIn.body.movements.length, 2);
    assert.ok(onlyIn.body.movements.every((movement) => movement.type === 'in'));

    const limited = await request(app)
      .get('/api/movements?limit=2')
      .set('Authorization', owner.auth);
    assert.deepEqual(
      limited.body.movements.map((movement) => movement.note),
      ['fourth', 'third'],
    );

    const badQueries = ['?type=sideways', '?product=abc', '?limit=0', '?limit=500', '?limit=abc'];
    for (const query of badQueries) {
      const res = await request(app).get(`/api/movements${query}`).set('Authorization', owner.auth);
      assert.equal(res.status, 400, `expected 400 for ${query}`);
    }

    const noAuth = await request(app).get('/api/movements');
    assert.equal(noAuth.status, 401);
  });
});
