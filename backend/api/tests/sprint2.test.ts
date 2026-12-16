import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { BusinessModel } from '../src/models/Business';
import { UserModel } from '../src/models/User';

let mongoServer: MongoMemoryServer | undefined;
const app = createApp();

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = 'test-jwt-secret-for-sprint2-vitest';
  process.env.GOOGLE_CLIENT_ID = '';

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
  await BusinessModel.deleteMany({});
  await UserModel.deleteMany({});
});

async function registerTestUser(name: string, email: string) {
  const res = await request(app).post('/api/auth/register').send({
    name,
    email,
    password: 'Password123!',
  });
  expect(res.status).toBe(201);
  return {
    token: res.body.data.token as string,
    user: res.body.data.user,
  };
}

describe('Sprint 2 — Profile & Business Onboarding API', () => {
  it('rejects unauthenticated requests (401) across all profile and business endpoints', async () => {
    const endpoints = [
      request(app).get('/api/profile/me'),
      request(app).patch('/api/profile/me').send({ fullName: 'Test Name' }),
      request(app).post('/api/business/onboarding').send({}),
      request(app).get('/api/business/me'),
      request(app).patch('/api/business/me').send({ businessName: 'New Name' }),
    ];

    const responses = await Promise.all(endpoints);
    for (const res of responses) {
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    }
  });

  it('maintains backward compatibility for Sprint 1 User documents without Sprint 2 fields', async () => {
    // Insert raw legacy Sprint 1 document directly into collection
    const insertResult = await mongoose.connection.collection('users').insertOne({
      name: 'Legacy Sprint1 User',
      email: 'legacy@example.com',
      provider: 'local',
      tokenVersion: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const hydrated = await UserModel.findById(insertResult.insertedId);
    expect(hydrated).not.toBeNull();
    const safe = hydrated!.toSafeUser();
    expect(safe.name).toBe('Legacy Sprint1 User');
    expect(safe.fullName).toBe('Legacy Sprint1 User');
    expect(safe.role).toBe('owner');
    expect(safe.onboardingCompleted).toBe(false);
    expect(safe.activeBusinessId).toBeUndefined();
  });

  it('GET /api/profile/me and PATCH /api/profile/me validate and update user profile fields', async () => {
    const { token } = await registerTestUser('Atif Shahbaz', 'atif@example.com');

    const getInitial = await request(app)
      .get('/api/profile/me')
      .set('Authorization', `Bearer ${token}`);
    expect(getInitial.status).toBe(200);
    expect(getInitial.body.data.user.fullName).toBe('Atif Shahbaz');
    expect(getInitial.body.data.user.onboardingCompleted).toBe(false);
    expect(getInitial.body.data.business).toBeNull();

    // Reject invalid profile updates (400)
    const badPatch = await request(app)
      .patch('/api/profile/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ fullName: 'A', phoneNumber: 'abc' });
    expect(badPatch.status).toBe(400);
    expect(badPatch.body.error.code).toBe('VALIDATION_ERROR');

    const emptyPatch = await request(app)
      .patch('/api/profile/me')
      .set('Authorization', `Bearer ${token}`)
      .send({});
    expect(emptyPatch.status).toBe(400);

    // Valid update
    const okPatch = await request(app)
      .patch('/api/profile/me')
      .set('Authorization', `Bearer ${token}`)
      .send({
        fullName: 'Muhammad Atif Shahbaz',
        phoneNumber: '+92 300 1234567',
        avatarUrl: 'https://example.com/avatar.png',
      });
    expect(okPatch.status).toBe(200);
    expect(okPatch.body.data.user.fullName).toBe('Muhammad Atif Shahbaz');
    expect(okPatch.body.data.user.name).toBe('Muhammad Atif Shahbaz');
    expect(okPatch.body.data.user.phoneNumber).toBe('+92 300 1234567');
    expect(okPatch.body.data.user.avatarUrl).toBe('https://example.com/avatar.png');
  });

  it('POST /api/business/onboarding validates fields, marks onboardingCompleted, and upserts idempotently', async () => {
    const { token, user } = await registerTestUser('Store Owner', 'owner@example.com');

    // Missing required fields -> 400
    const invalidRes = await request(app)
      .post('/api/business/onboarding')
      .set('Authorization', `Bearer ${token}`)
      .send({
        businessName: 'A',
        businessCategory: '',
        contactEmail: 'invalid-email',
        contactPhone: '123',
        address: { city: '' },
      });
    expect(invalidRes.status).toBe(400);
    expect(invalidRes.body.error.code).toBe('VALIDATION_ERROR');
    expect(invalidRes.body.error.details).toBeDefined();

    // Initial onboarding submission -> 201
    const firstRes = await request(app)
      .post('/api/business/onboarding')
      .set('Authorization', `Bearer ${token}`)
      .send({
        businessName: 'Al-Barakah Grocery',
        businessCategory: 'Grocery',
        description: 'Fresh daily groceries & staples',
        contactEmail: 'STORE@EXAMPLE.COM',
        contactPhone: '+92 321 7654321',
        address: {
          street: 'Shop 12, Main Market',
          city: 'Lahore',
          state: 'Punjab',
          country: 'Pakistan',
        },
        currency: 'pkr',
      });

    expect(firstRes.status).toBe(201);
    expect(firstRes.body.data.user.onboardingCompleted).toBe(true);
    expect(firstRes.body.data.user.activeBusinessId).toBe(firstRes.body.data.business.id);
    expect(firstRes.body.data.business.businessName).toBe('Al-Barakah Grocery');
    expect(firstRes.body.data.business.contactEmail).toBe('store@example.com');
    expect(firstRes.body.data.business.currency).toBe('PKR');

    // Repeated onboarding submission -> idempotent upsert (200), zero duplicate documents
    const secondRes = await request(app)
      .post('/api/business/onboarding')
      .set('Authorization', `Bearer ${token}`)
      .send({
        businessName: 'Al-Barakah Superstore',
        businessCategory: 'Retail',
        contactEmail: 'store@example.com',
        contactPhone: '+92 321 7654321',
        address: {
          city: 'Islamabad',
        },
        currency: 'USD',
      });

    expect(secondRes.status).toBe(200);
    expect(secondRes.body.data.business.id).toBe(firstRes.body.data.business.id);
    expect(secondRes.body.data.business.businessName).toBe('Al-Barakah Superstore');
    expect(secondRes.body.data.business.address.city).toBe('Islamabad');
    expect(secondRes.body.data.business.currency).toBe('USD');

    const count = await BusinessModel.countDocuments({ ownerId: user.id });
    expect(count).toBe(1);
  });

  it('GET/PATCH /api/business/me enforces owner isolation and updates business fields cleanly', async () => {
    const ownerA = await registerTestUser('Owner A', 'ownera@example.com');
    const ownerB = await registerTestUser('Owner B', 'ownerb@example.com');

    // Before onboarding, GET/PATCH return 404
    const beforeGet = await request(app)
      .get('/api/business/me')
      .set('Authorization', `Bearer ${ownerA.token}`);
    expect(beforeGet.status).toBe(404);
    expect(beforeGet.body.error.code).toBe('BUSINESS_NOT_FOUND');

    // Owner A onboards Store A
    const onboardA = await request(app)
      .post('/api/business/onboarding')
      .set('Authorization', `Bearer ${ownerA.token}`)
      .send({
        businessName: 'Owner A Hardware',
        businessCategory: 'Hardware',
        contactEmail: 'ownera@example.com',
        contactPhone: '+92 300 1111111',
        address: {
          street: '10 Hall Road',
          city: 'Lahore',
          country: 'Pakistan',
        },
        currency: 'PKR',
      });
    expect(onboardA.status).toBe(201);

    // Owner B (un-onboarded) cannot read or overwrite Owner A's business
    const bGet = await request(app)
      .get('/api/business/me')
      .set('Authorization', `Bearer ${ownerB.token}`);
    expect(bGet.status).toBe(404);

    const bPatch = await request(app)
      .patch('/api/business/me')
      .set('Authorization', `Bearer ${ownerB.token}`)
      .send({ businessName: 'Hijacked Store Name' });
    expect(bPatch.status).toBe(404);

    // Owner B onboards Store B and updates Store B
    await request(app)
      .post('/api/business/onboarding')
      .set('Authorization', `Bearer ${ownerB.token}`)
      .send({
        businessName: 'Owner B Garments',
        businessCategory: 'Garment',
        contactEmail: 'ownerb@example.com',
        contactPhone: '+92 300 2222222',
        address: { city: 'Karachi' },
        currency: 'PKR',
      });

    const bUpdate = await request(app)
      .patch('/api/business/me')
      .set('Authorization', `Bearer ${ownerB.token}`)
      .send({ businessName: 'Owner B Fashion House' });
    expect(bUpdate.status).toBe(200);
    expect(bUpdate.body.data.business.businessName).toBe('Owner B Fashion House');

    // Confirm Owner A's business was untouched, then partially update Owner A's business
    const aGet = await request(app)
      .get('/api/business/me')
      .set('Authorization', `Bearer ${ownerA.token}`);
    expect(aGet.status).toBe(200);
    expect(aGet.body.data.business.businessName).toBe('Owner A Hardware');

    const aPatch = await request(app)
      .patch('/api/business/me')
      .set('Authorization', `Bearer ${ownerA.token}`)
      .send({
        businessName: 'Owner A Pro Hardware',
        address: { street: '22 Brandreth Road' },
      });
    expect(aPatch.status).toBe(200);
    expect(aPatch.body.data.business.businessName).toBe('Owner A Pro Hardware');
    // City and country preserved when only street updated
    expect(aPatch.body.data.business.address.city).toBe('Lahore');
    expect(aPatch.body.data.business.address.street).toBe('22 Brandreth Road');
    expect(aPatch.body.data.business.address.country).toBe('Pakistan');

    // Profile hub endpoint returns both user + updated business
    const aProfile = await request(app)
      .get('/api/profile/me')
      .set('Authorization', `Bearer ${ownerA.token}`);
    expect(aProfile.status).toBe(200);
    expect(aProfile.body.data.user.onboardingCompleted).toBe(true);
    expect(aProfile.body.data.business.businessName).toBe('Owner A Pro Hardware');
  });
});
