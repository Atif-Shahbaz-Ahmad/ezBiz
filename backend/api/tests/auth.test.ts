import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { UserModel } from '../src/models/User';
import * as mailer from '../src/services/mailer';

let mongoServer: MongoMemoryServer | undefined;
const app = createApp();

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = 'test-jwt-secret-for-vitest';
  process.env.GOOGLE_CLIENT_ID = '';
  process.env.SMTP_HOST = '';

  const testUri = process.env.TEST_MONGODB_URI?.trim();
  if (testUri) {
    await mongoose.connect(testUri);
  } else {
    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());
  }
}, 600_000);

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

beforeEach(async () => {
  await UserModel.deleteMany({});
});

describe('Health & Auth API', () => {
  it('GET /api/health returns ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ok');
  });

  it('POST /api/auth/register creates a user with hashed password and returns token', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Atif Shahbaz',
      email: 'atif@example.com',
      password: 'Password123!',
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toBeTypeOf('string');
    expect(res.body.data.user.email).toBe('atif@example.com');
    expect(res.body.data.user.passwordHash).toBeUndefined();

    const dbUser = await UserModel.findOne({ email: 'atif@example.com' }).select('+passwordHash');
    expect(dbUser).not.toBeNull();
    expect(dbUser?.passwordHash).toBeDefined();
    expect(dbUser?.passwordHash).not.toBe('Password123!');
  });

  it('POST /api/auth/register rejects duplicate email', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'User One',
      email: 'dup@example.com',
      password: 'Password123!',
    });

    const res = await request(app).post('/api/auth/register').send({
      name: 'User Two',
      email: 'dup@example.com',
      password: 'Password123!',
    });

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('EMAIL_ALREADY_EXISTS');
  });

  it('POST /api/auth/register validates email and password length', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'A',
      email: 'not-an-email',
      password: '123',
    });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('POST /api/auth/login succeeds with valid credentials and fails with wrong password', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Login User',
      email: 'login@example.com',
      password: 'Password123!',
    });

    const okRes = await request(app).post('/api/auth/login').send({
      email: 'login@example.com',
      password: 'Password123!',
    });
    expect(okRes.status).toBe(200);
    expect(okRes.body.success).toBe(true);
    expect(okRes.body.data.token).toBeTypeOf('string');

    const badRes = await request(app).post('/api/auth/login').send({
      email: 'login@example.com',
      password: 'WrongPassword!',
    });
    expect(badRes.status).toBe(401);
    expect(badRes.body.success).toBe(false);
    expect(badRes.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('GET /api/auth/me requires valid bearer token', async () => {
    const noTokenRes = await request(app).get('/api/auth/me');
    expect(noTokenRes.status).toBe(401);

    const badTokenRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer invalid.token.here');
    expect(badTokenRes.status).toBe(401);

    const regRes = await request(app).post('/api/auth/register').send({
      name: 'Me User',
      email: 'me@example.com',
      password: 'Password123!',
    });
    const token = regRes.body.data.token as string;

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.success).toBe(true);
    expect(meRes.body.data.user.email).toBe('me@example.com');
  });

  it('POST /api/auth/logout returns stateless logout confirmation', async () => {
    const res = await request(app).post('/api/auth/logout');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.loggedOut).toBe(true);
  });

  it('POST /api/auth/google returns 503 when GOOGLE_CLIENT_ID is not configured', async () => {
    const res = await request(app).post('/api/auth/google').send({
      idToken: 'fake-google-id-token',
    });
    expect(res.status).toBe(503);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('GOOGLE_AUTH_NOT_CONFIGURED');
  });

  it('POST /api/auth/forgot-password returns 503 when SMTP is not configured', async () => {
    const res = await request(app).post('/api/auth/forgot-password').send({
      email: 'atif@example.com',
    });
    expect(res.status).toBe(503);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('EMAIL_NOT_CONFIGURED');
  });

  it('POST /api/auth/forgot-password and /reset-password reset password and invalidate old JWT', async () => {
    const regRes = await request(app).post('/api/auth/register').send({
      name: 'Reset User',
      email: 'reset@example.com',
      password: 'Password123',
    });
    const oldToken = regRes.body.data.token as string;

    let capturedCode = '';
    vi.spyOn(mailer, 'isEmailConfigured').mockReturnValue(true);
    vi.spyOn(mailer, 'sendPasswordResetEmail').mockImplementation(async (_to, _name, code) => {
      capturedCode = code;
    });

    const forgotRes = await request(app).post('/api/auth/forgot-password').send({
      email: 'reset@example.com',
    });
    expect(forgotRes.status).toBe(200);
    expect(forgotRes.body.success).toBe(true);
    expect(capturedCode).toMatch(/^\d{6}$/);

    // Wrong code is rejected
    const badResetRes = await request(app).post('/api/auth/reset-password').send({
      email: 'reset@example.com',
      code: capturedCode === '000000' ? '111111' : '000000',
      newPassword: 'NewPassword456',
    });
    expect(badResetRes.status).toBe(400);
    expect(badResetRes.body.error.code).toBe('INVALID_RESET_CODE');

    // Valid code resets password and bumps tokenVersion
    const resetRes = await request(app).post('/api/auth/reset-password').send({
      email: 'reset@example.com',
      code: capturedCode,
      newPassword: 'NewPassword456',
    });
    expect(resetRes.status).toBe(200);
    expect(resetRes.body.success).toBe(true);

    // Old JWT is now rejected
    const meWithOldToken = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${oldToken}`);
    expect(meWithOldToken.status).toBe(401);
    expect(meWithOldToken.body.error.code).toBe('SESSION_EXPIRED');

    // Login with new password succeeds
    const loginNewRes = await request(app).post('/api/auth/login').send({
      email: 'reset@example.com',
      password: 'NewPassword456',
    });
    expect(loginNewRes.status).toBe(200);
    expect(loginNewRes.body.data.token).toBeTypeOf('string');

    vi.restoreAllMocks();
  });
});
