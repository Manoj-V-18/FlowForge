const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const User = require('../src/models/User');
const env = require('../src/config/env');

describe('Auth API', () => {
  test('POST /api/auth/register creates user, hashes password, and omits password from response', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Ada Lovelace',
      email: 'ada@flowforge.dev',
      password: 'password123',
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toBeTruthy();
    expect(res.body.data.user).toMatchObject({
      name: 'Ada Lovelace',
      email: 'ada@flowforge.dev',
    });
    expect(res.body.data.user.password).toBeUndefined();
    expect(res.body.data.user.createdAt).toBeTruthy();
    expect(res.body.data.user.updatedAt).toBeTruthy();

    const dbUser = await User.findOne({ email: 'ada@flowforge.dev' }).select('+password');
    expect(dbUser).not.toBeNull();
    expect(dbUser.password).not.toBe('password123');
    expect(dbUser.password.startsWith('$2')).toBe(true);
  });

  test('POST /api/auth/register rejects duplicate email with 409', async () => {
    const payload = {
      name: 'Ada Lovelace',
      email: 'ada@flowforge.dev',
      password: 'password123',
    };

    await request(app).post('/api/auth/register').send(payload);
    const res = await request(app).post('/api/auth/register').send(payload);

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('EMAIL_IN_USE');
  });

  test('POST /api/auth/register validates request body with 400', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'A',
      email: 'not-an-email',
      password: '123',
    });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details.length).toBeGreaterThanOrEqual(1);
  });

  test('POST /api/auth/login succeeds with valid credentials and rejects wrong password/unknown email', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Grace Hopper',
      email: 'grace@flowforge.dev',
      password: 'secret123',
    });

    const wrongPasswordRes = await request(app).post('/api/auth/login').send({
      email: 'grace@flowforge.dev',
      password: 'wrong-password',
    });
    expect(wrongPasswordRes.status).toBe(401);
    expect(wrongPasswordRes.body.error.code).toBe('INVALID_CREDENTIALS');

    const unknownEmailRes = await request(app).post('/api/auth/login').send({
      email: 'nobody@flowforge.dev',
      password: 'secret123',
    });
    expect(unknownEmailRes.status).toBe(401);
    expect(unknownEmailRes.body.error.code).toBe('INVALID_CREDENTIALS');

    const goodRes = await request(app).post('/api/auth/login').send({
      email: 'grace@flowforge.dev',
      password: 'secret123',
    });
    expect(goodRes.status).toBe(200);
    expect(goodRes.body.success).toBe(true);
    expect(goodRes.body.data.token).toBeTruthy();
    expect(goodRes.body.data.user.email).toBe('grace@flowforge.dev');
    expect(goodRes.body.data.user.password).toBeUndefined();
  });

  test('GET /api/auth/me blocks missing, invalid, and expired tokens and allows valid JWT', async () => {
    const noAuth = await request(app).get('/api/auth/me');
    expect(noAuth.status).toBe(401);

    const invalidToken = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer invalid.jwt.token');
    expect(invalidToken.status).toBe(401);

    const expiredToken = jwt.sign({ sub: '507f1f77bcf86cd799439011' }, env.JWT_SECRET, {
      expiresIn: '-1s',
    });
    const expiredRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${expiredToken}`);
    expect(expiredRes.status).toBe(401);

    const registerRes = await request(app).post('/api/auth/register').send({
      name: 'Alan Turing',
      email: 'alan@flowforge.dev',
      password: 'password123',
    });

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${registerRes.body.data.token}`);

    expect(meRes.status).toBe(200);
    expect(meRes.body.success).toBe(true);
    expect(meRes.body.data.user).toMatchObject({
      name: 'Alan Turing',
      email: 'alan@flowforge.dev',
    });
    expect(meRes.body.data.user.password).toBeUndefined();
  });
});
