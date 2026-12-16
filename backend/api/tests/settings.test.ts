import fs from 'fs/promises';
import path from 'path';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { BusinessModel } from '../src/models/Business';
import { ContactModel } from '../src/models/Contact';
import { OrderModel } from '../src/models/Order';
import { PaymentModel } from '../src/models/Payment';
import { ProductModel } from '../src/models/Product';
import { UserModel } from '../src/models/User';
import { getUploadsDir } from '../src/services/uploadService';

let mongoServer: MongoMemoryServer | undefined;
const app = createApp();
const createdUploadFiles: string[] = [];

// Minimal valid 1x1 PNG buffer
const VALID_PNG_BUFFER = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
  'hex'
);

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = 'test-jwt-secret-for-settings-vitest';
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
  for (const filename of createdUploadFiles) {
    await fs.unlink(path.join(getUploadsDir(), filename)).catch(() => undefined);
  }
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

beforeEach(async () => {
  await Promise.all([
    PaymentModel.deleteMany({}),
    OrderModel.deleteMany({}),
    ContactModel.deleteMany({}),
    ProductModel.deleteMany({}),
    BusinessModel.deleteMany({}),
    UserModel.deleteMany({}),
  ]);
});

async function registerAndOnboard(email: string) {
  const regRes = await request(app).post('/api/auth/register').send({
    name: 'Settings Tester',
    email,
    password: 'Password123!',
  });
  expect(regRes.status).toBe(201);
  const token = regRes.body.data.token as string;

  const onboardRes = await request(app)
    .post('/api/business/onboarding')
    .set('Authorization', `Bearer ${token}`)
    .send({
      businessName: 'Crescent Traders',
      businessCategory: 'Retail',
      contactEmail: email,
      contactPhone: '+92 300 5556667',
      address: { city: 'Lahore' },
      currency: 'PKR',
    });
  expect(onboardRes.status).toBe(201);

  return { token, userId: regRes.body.data.user.id as string };
}

describe('Settings & Preferences Suite (/api/users, /api/uploads, /api/business/settings)', () => {
  it('updates user profile and persists theme, language, notifications, and invoice preferences', async () => {
    const { token } = await registerAndOnboard('prefs@example.com');

    const initialGet = await request(app)
      .get('/api/users/me')
      .set('Authorization', `Bearer ${token}`);
    expect(initialGet.status).toBe(200);
    expect(initialGet.body.data.user.preferences.theme).toBe('light');
    expect(initialGet.body.data.user.preferences.language).toBe('en');
    expect(initialGet.body.data.user.preferences.notifications.lowStockAlerts).toBe(true);

    const patchRes = await request(app)
      .patch('/api/users/me')
      .set('Authorization', `Bearer ${token}`)
      .send({
        fullName: 'Tariq Mahmood',
        phone: '+92 321 9876543',
        preferences: {
          theme: 'dark',
          language: 'ps',
          biometricLockEnabled: true,
          notifications: {
            dailySummary: true,
            lowStockAlerts: false,
          },
          invoiceDefaults: {
            defaultTaxRate: 17,
            paymentTermsDays: 14,
            invoiceFooterNote: 'Goods once sold will not be returned.',
            showLogoOnInvoice: false,
          },
        },
      });

    expect(patchRes.status).toBe(200);
    const updated = patchRes.body.data.user;
    expect(updated.fullName).toBe('Tariq Mahmood');
    expect(updated.phoneNumber).toBe('+92 321 9876543');
    expect(updated.phone).toBe('+92 321 9876543');
    expect(updated.preferences.theme).toBe('dark');
    expect(updated.preferences.language).toBe('ps');
    expect(updated.preferences.biometricLockEnabled).toBe(true);
    expect(updated.preferences.notifications.dailySummary).toBe(true);
    expect(updated.preferences.notifications.lowStockAlerts).toBe(false);
    expect(updated.preferences.notifications.orderUpdates).toBe(true);
    expect(updated.preferences.invoiceDefaults.defaultTaxRate).toBe(17);
    expect(updated.preferences.invoiceDefaults.paymentTermsDays).toBe(14);
    expect(updated.preferences.invoiceDefaults.showLogoOnInvoice).toBe(false);

    // Re-fetch to verify DB persistence
    const afterGet = await request(app)
      .get('/api/users/me')
      .set('Authorization', `Bearer ${token}`);
    expect(afterGet.status).toBe(200);
    expect(afterGet.body.data.user.preferences.theme).toBe('dark');
    expect(afterGet.body.data.user.preferences.language).toBe('ps');
  });

  it('validates image uploads (accepts valid PNG, serves statically, rejects invalid MIME & oversized files)', async () => {
    const { token } = await registerAndOnboard('upload@example.com');

    // Valid PNG upload to /api/users/me/avatar
    const avatarRes = await request(app)
      .post('/api/users/me/avatar')
      .set('Authorization', `Bearer ${token}`)
      .attach('image', VALID_PNG_BUFFER, { filename: 'avatar.png', contentType: 'image/png' });

    expect(avatarRes.status).toBe(200);
    expect(avatarRes.body.data.path).toMatch(/^\/uploads\/.+\.png$/);
    expect(avatarRes.body.data.user.avatarUrl).toContain('/uploads/');
    createdUploadFiles.push(path.basename(avatarRes.body.data.path));

    // Verify static serving works
    const staticRes = await request(app).get(avatarRes.body.data.path);
    expect(staticRes.status).toBe(200);
    expect(staticRes.headers['cross-origin-resource-policy']).toBe('cross-origin');

    // Reject non-image MIME type
    const badMime = await request(app)
      .post('/api/uploads/image')
      .set('Authorization', `Bearer ${token}`)
      .attach('image', Buffer.from('hello world'), {
        filename: 'notes.txt',
        contentType: 'text/plain',
      });
    expect(badMime.status).toBe(400);
    expect(badMime.body.error.code).toBe('INVALID_FILE_TYPE');

    // Reject spoofed PNG header
    const spoofedPng = await request(app)
      .post('/api/uploads/image')
      .set('Authorization', `Bearer ${token}`)
      .attach('image', Buffer.from('not-actually-a-png-header'), {
        filename: 'fake.png',
        contentType: 'image/png',
      });
    expect(spoofedPng.status).toBe(400);
    expect(spoofedPng.body.error.code).toBe('INVALID_FILE_TYPE');

    // Reject > 5MB file
    const bigBuf = Buffer.concat([VALID_PNG_BUFFER, Buffer.alloc(5 * 1024 * 1024 + 100)]);
    const tooBig = await request(app)
      .post('/api/uploads/image')
      .set('Authorization', `Bearer ${token}`)
      .attach('image', bigBuf, { filename: 'huge.png', contentType: 'image/png' });
    expect(tooBig.status).toBe(400);
    expect(tooBig.body.error.code).toBe('FILE_TOO_LARGE');
  });

  it('changes password securely, rejects wrong current password, and invalidates old tokens', async () => {
    const { token } = await registerAndOnboard('sec@example.com');

    // Wrong current password -> 401
    const wrongCurrent = await request(app)
      .post('/api/users/me/change-password')
      .set('Authorization', `Bearer ${token}`)
      .send({
        currentPassword: 'WrongPassword1!',
        newPassword: 'NewPassword123!',
      });
    expect(wrongCurrent.status).toBe(401);
    expect(wrongCurrent.body.error.code).toBe('INVALID_CURRENT_PASSWORD');

    // Valid password change -> 200 + fresh token
    const okChange = await request(app)
      .post('/api/users/me/change-password')
      .set('Authorization', `Bearer ${token}`)
      .send({
        currentPassword: 'Password123!',
        newPassword: 'NewPassword123!',
      });
    expect(okChange.status).toBe(200);
    const freshToken = okChange.body.data.token as string;
    expect(freshToken).toBeTruthy();

    // Old token should now be rejected
    const oldTokenCheck = await request(app)
      .get('/api/users/me')
      .set('Authorization', `Bearer ${token}`);
    expect(oldTokenCheck.status).toBe(401);

    // Fresh token works, and login with new password works
    const newTokenCheck = await request(app)
      .get('/api/users/me')
      .set('Authorization', `Bearer ${freshToken}`);
    expect(newTokenCheck.status).toBe(200);

    const loginNew = await request(app).post('/api/auth/login').send({
      email: 'sec@example.com',
      password: 'NewPassword123!',
    });
    expect(loginNew.status).toBe(200);
  });

  it('updates business billing/invoice settings, business logo, and exports user data snapshot', async () => {
    const { token } = await registerAndOnboard('bizsettings@example.com');

    const bizPatch = await request(app)
      .patch('/api/business/settings')
      .set('Authorization', `Bearer ${token}`)
      .send({
        taxId: 'NTN-445566-1',
        defaultTaxRate: 16,
        defaultLowStockThreshold: 10,
        paymentTermsDays: 15,
        invoiceFooterNote: 'JazakAllah Khair for shopping with us!',
        showLogoOnInvoice: true,
        currency: 'USD',
      });

    expect(bizPatch.status).toBe(200);
    expect(bizPatch.body.data.business.taxId).toBe('NTN-445566-1');
    expect(bizPatch.body.data.business.defaultTaxRate).toBe(16);
    expect(bizPatch.body.data.business.defaultLowStockThreshold).toBe(10);
    expect(bizPatch.body.data.business.paymentTermsDays).toBe(15);
    expect(bizPatch.body.data.business.invoiceFooterNote).toBe(
      'JazakAllah Khair for shopping with us!'
    );
    expect(bizPatch.body.data.business.currency).toBe('USD');

    // Logo upload
    const logoRes = await request(app)
      .post('/api/business/logo')
      .set('Authorization', `Bearer ${token}`)
      .attach('image', VALID_PNG_BUFFER, { filename: 'logo.png', contentType: 'image/png' });
    expect(logoRes.status).toBe(200);
    expect(logoRes.body.data.business.logoUrl).toContain('/uploads/');
    createdUploadFiles.push(path.basename(logoRes.body.data.path));

    // Export endpoint
    const exportRes = await request(app)
      .get('/api/users/me/export')
      .set('Authorization', `Bearer ${token}`);
    expect(exportRes.status).toBe(200);
    expect(exportRes.body.data.business.taxId).toBe('NTN-445566-1');
    expect(exportRes.body.data.summary.productsCount).toBe(0);
    expect(Array.isArray(exportRes.body.data.orders)).toBe(true);
  });
});
