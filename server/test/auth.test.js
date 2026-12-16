import { after, before, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { clearTestDb, registerUser, startTestDb, stopTestDb } from './helpers.js';

let app;

before(async () => {
  app = await startTestDb();
});
beforeEach(clearTestDb);
after(stopTestDb);

const newUser = { name: 'Asha Rao', email: 'asha@example.com', password: 'secret123' };

describe('Auth API', () => {
  test('GET /api/health returns ok', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'ok');
  });

  test('POST /api/auth/register creates a user and returns a token', async () => {
    const res = await request(app).post('/api/auth/register').send(newUser);

    assert.equal(res.status, 201);
    assert.equal(typeof res.body.token, 'string');
    assert.equal(res.body.user.name, 'Asha Rao');
    assert.equal(res.body.user.email, 'asha@example.com');
    assert.ok(res.body.user.id);
    assert.equal(res.body.user.passwordHash, undefined);
    assert.equal(res.body.user.password, undefined);
  });

  test('register stores a bcrypt hash, never the plain password', async () => {
    const { User } = await import('../src/models/User.js');
    await request(app).post('/api/auth/register').send(newUser).expect(201);

    const stored = await User.findOne({ email: newUser.email }).select('+passwordHash');
    assert.ok(stored);
    assert.notEqual(stored.passwordHash, newUser.password);
    assert.match(stored.passwordHash, /^\$2[aby]\$/);
    assert.equal(await bcrypt.compare(newUser.password, stored.passwordHash), true);
  });

  test('register lowercases the email', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...newUser, email: '  Asha@Example.COM ' });

    assert.equal(res.status, 201);
    assert.equal(res.body.user.email, 'asha@example.com');
  });

  test('register rejects a duplicate email (case-insensitive) with 409', async () => {
    await request(app).post('/api/auth/register').send(newUser).expect(201);

    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...newUser, email: 'ASHA@example.com' });

    assert.equal(res.status, 409);
    assert.match(res.body.error.message, /already exists/i);
    assert.ok(res.body.error.fields.email);
  });

  test('register validates every field with 400 and field messages', async () => {
    const res = await request(app).post('/api/auth/register').send({});

    assert.equal(res.status, 400);
    assert.ok(res.body.error.message);
    assert.ok(res.body.error.fields.name);
    assert.ok(res.body.error.fields.email);
    assert.ok(res.body.error.fields.password);
  });

  test('register rejects a weak password', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...newUser, password: 'short' });

    assert.equal(res.status, 400);
    assert.ok(res.body.error.fields.password);
  });

  test('register rejects a malformed email', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...newUser, email: 'not-an-email' });

    assert.equal(res.status, 400);
    assert.ok(res.body.error.fields.email);
  });

  test('login returns a token for valid credentials', async () => {
    await request(app).post('/api/auth/register').send(newUser).expect(201);

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'Asha@Example.com', password: newUser.password });

    assert.equal(res.status, 200);
    assert.equal(typeof res.body.token, 'string');
    assert.equal(res.body.user.email, 'asha@example.com');
    assert.equal(res.body.user.passwordHash, undefined);
  });

  test('login gives the same 401 for wrong password and unknown email', async () => {
    await request(app).post('/api/auth/register').send(newUser).expect(201);

    const wrongPassword = await request(app)
      .post('/api/auth/login')
      .send({ email: newUser.email, password: 'wrong-password1' });
    const unknownEmail = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: 'secret123' });

    assert.equal(wrongPassword.status, 401);
    assert.equal(unknownEmail.status, 401);
    assert.equal(wrongPassword.body.error.message, 'Invalid email or password.');
    assert.equal(unknownEmail.body.error.message, 'Invalid email or password.');
  });

  test('GET /api/auth/me returns the logged-in user', async () => {
    const { auth, user } = await registerUser(app);

    const res = await request(app).get('/api/auth/me').set('Authorization', auth);

    assert.equal(res.status, 200);
    assert.equal(res.body.user.id, user.id);
    assert.equal(res.body.user.email, user.email);
  });

  test('protected routes reject missing, malformed and invalid tokens with 401', async () => {
    const missing = await request(app).get('/api/auth/me');
    const malformed = await request(app).get('/api/auth/me').set('Authorization', 'Token abc');
    const invalid = await request(app).get('/api/auth/me').set('Authorization', 'Bearer not.a.jwt');

    for (const res of [missing, malformed, invalid]) {
      assert.equal(res.status, 401);
      assert.ok(res.body.error.message);
    }
  });

  test('invalid JSON body returns a clear 400', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": ');

    assert.equal(res.status, 400);
    assert.match(res.body.error.message, /valid JSON/i);
  });

  test('unknown API route returns 404 in the standard error shape', async () => {
    const res = await request(app).get('/api/does-not-exist');

    assert.equal(res.status, 404);
    assert.match(res.body.error.message, /Route not found/);
  });
});
