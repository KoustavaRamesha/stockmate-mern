/**
 * Shared test setup. Each test file runs in its own process, starts an
 * in-memory MongoDB, and connects Mongoose to it. No real database is touched.
 */
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-for-stockmate-tests-only';
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/stockmate-test-placeholder';
process.env.CLIENT_ORIGIN = 'http://localhost:5173';

import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';

let mongo;

export async function startTestDb() {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri('stockmate_test'));

  const [{ createApp }, { User }, { Product }, { Movement }] = await Promise.all([
    import('../src/app.js'),
    import('../src/models/User.js'),
    import('../src/models/Product.js'),
    import('../src/models/Movement.js'),
  ]);

  // Wait for unique indexes to be built before tests rely on them.
  await Promise.all([User.init(), Product.init(), Movement.init()]);

  return createApp();
}

export async function clearTestDb() {
  const collections = mongoose.connection.collections;
  await Promise.all(Object.values(collections).map((collection) => collection.deleteMany({})));
}

export async function stopTestDb() {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
}

export async function registerUser(app, overrides = {}) {
  const details = {
    name: 'Asha Rao',
    email: 'asha@example.com',
    password: 'secret123',
    ...overrides,
  };
  const res = await request(app).post('/api/auth/register').send(details);
  if (res.status !== 201) {
    throw new Error(`registerUser failed (${res.status}): ${JSON.stringify(res.body)}`);
  }
  return {
    token: res.body.token,
    user: res.body.user,
    auth: `Bearer ${res.body.token}`,
    details,
  };
}

export function sampleProduct(overrides = {}) {
  return {
    name: 'Basmati Rice',
    sku: 'RICE-1',
    category: 'Grains',
    unit: 'kg',
    costPrice: 80,
    sellingPrice: 110,
    quantity: 20,
    reorderLevel: 5,
    supplier: 'Kumar Traders',
    ...overrides,
  };
}

/** Create a product through the API and return the product object. */
export async function createProductAs(app, auth, overrides = {}) {
  const res = await request(app)
    .post('/api/products')
    .set('Authorization', auth)
    .send(sampleProduct(overrides));
  if (res.status !== 201) {
    throw new Error(`createProductAs failed (${res.status}): ${JSON.stringify(res.body)}`);
  }
  return res.body.product;
}
