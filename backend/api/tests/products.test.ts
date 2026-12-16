import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { BusinessModel } from '../src/models/Business';
import { ProductModel } from '../src/models/Product';
import { UserModel } from '../src/models/User';

let mongoServer: MongoMemoryServer | undefined;
const app = createApp();

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = 'test-jwt-secret-for-products-vitest';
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
  await ProductModel.deleteMany({});
  await BusinessModel.deleteMany({});
  await UserModel.deleteMany({});
});

async function createOnboardedOwner(name: string, email: string, storeName: string) {
  const regRes = await request(app).post('/api/auth/register').send({
    name,
    email,
    password: 'Password123!',
  });
  expect(regRes.status).toBe(201);
  const token = regRes.body.data.token as string;

  const onboardRes = await request(app)
    .post('/api/business/onboarding')
    .set('Authorization', `Bearer ${token}`)
    .send({
      businessName: storeName,
      businessCategory: 'Grocery',
      contactEmail: email,
      contactPhone: '+92 300 1234567',
      address: { city: 'Lahore' },
      currency: 'PKR',
    });
  expect(onboardRes.status).toBe(201);

  return {
    token,
    userId: regRes.body.data.user.id as string,
    businessId: onboardRes.body.data.business.id as string,
  };
}

describe('Sprint 2 Part B — Product Catalog API (/api/products)', () => {
  it('rejects unauthenticated requests (401)', async () => {
    const fakeId = new mongoose.Types.ObjectId().toString();
    const responses = await Promise.all([
      request(app).get('/api/products'),
      request(app).get(`/api/products/${fakeId}`),
      request(app).post('/api/products').send({ name: 'Sugar', sellingPrice: 150 }),
      request(app).patch(`/api/products/${fakeId}`).send({ sellingPrice: 160 }),
      request(app).delete(`/api/products/${fakeId}`),
    ]);

    for (const res of responses) {
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    }
  });

  it('rejects negative sellingPrice (400) and invalid payloads', async () => {
    const owner = await createOnboardedOwner('Owner One', 'owner1@example.com', 'Store One');

    const negPrice = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ name: 'Milk', sellingPrice: -10 });
    expect(negPrice.status).toBe(400);
    expect(negPrice.body.error.code).toBe('VALIDATION_ERROR');

    const emptyName = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ name: '   ', sellingPrice: 50 });
    expect(emptyName.status).toBe(400);
    expect(emptyName.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('supports POST, GET (with search/category/status), PATCH, DELETE, and duplicate SKU (409)', async () => {
    const owner = await createOnboardedOwner('Owner One', 'owner1@example.com', 'Store One');

    // Create product 1 with SKU
    const p1 = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        name: 'Basmati Rice 5kg',
        sku: 'rice-5kg',
        category: 'Grains',
        sellingPrice: 1850,
        costPrice: 1600,
        unit: 'bag',
        stockQuantity: 25,
        trackStock: true,
      });
    expect(p1.status).toBe(201);
    expect(p1.body.data.product.sku).toBe('RICE-5KG');
    expect(p1.body.data.product.isActive).toBe(true);
    const p1Id = p1.body.data.product.id as string;

    // Duplicate SKU in same business -> 409
    const dupSku = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        name: 'Another Rice',
        sku: 'RICE-5KG',
        sellingPrice: 1900,
      });
    expect(dupSku.status).toBe(409);
    expect(dupSku.body.error.code).toBe('DUPLICATE_SKU');

    // Create two products without SKU (sparse index allows multiple)
    const p2 = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        name: 'Cooking Oil 1L',
        category: 'Oils',
        sellingPrice: 540,
        isActive: false,
      });
    expect(p2.status).toBe(201);

    const p3 = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        name: 'Brown Sugar 1kg',
        category: 'Grains',
        sellingPrice: 220,
      });
    expect(p3.status).toBe(201);

    // GET all
    const listAll = await request(app)
      .get('/api/products')
      .set('Authorization', `Bearer ${owner.token}`);
    expect(listAll.status).toBe(200);
    expect(listAll.body.data.products).toHaveLength(3);

    // GET ?status=active & ?status=inactive
    const listActive = await request(app)
      .get('/api/products?status=active')
      .set('Authorization', `Bearer ${owner.token}`);
    expect(listActive.body.data.products).toHaveLength(2);

    const listInactive = await request(app)
      .get('/api/products?status=inactive')
      .set('Authorization', `Bearer ${owner.token}`);
    expect(listInactive.body.data.products).toHaveLength(1);
    expect(listInactive.body.data.products[0].name).toBe('Cooking Oil 1L');

    // GET ?category=Grains&search=rice
    const searchRes = await request(app)
      .get('/api/products?category=Grains&search=rice')
      .set('Authorization', `Bearer ${owner.token}`);
    expect(searchRes.body.data.products).toHaveLength(1);
    expect(searchRes.body.data.products[0].id).toBe(p1Id);

    // GET single
    const getOne = await request(app)
      .get(`/api/products/${p1Id}`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(getOne.status).toBe(200);
    expect(getOne.body.data.product.name).toBe('Basmati Rice 5kg');

    // PATCH update
    const patchRes = await request(app)
      .patch(`/api/products/${p1Id}`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ sellingPrice: 1950, isActive: false });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.product.sellingPrice).toBe(1950);
    expect(patchRes.body.data.product.isActive).toBe(false);

    // DELETE
    const delRes = await request(app)
      .delete(`/api/products/${p1Id}`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.data.deleted).toBe(true);

    const afterDel = await request(app)
      .get(`/api/products/${p1Id}`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(afterDel.status).toBe(404);
  });

  it('enforces owner/business isolation across GET, PATCH, and DELETE', async () => {
    const ownerA = await createOnboardedOwner('Owner A', 'ownera@example.com', 'Store A');
    const ownerB = await createOnboardedOwner('Owner B', 'ownerb@example.com', 'Store B');

    const createdA = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${ownerA.token}`)
      .send({ name: 'Owner A Item', sku: 'SHARED-SKU', sellingPrice: 100 });
    expect(createdA.status).toBe(201);
    const itemAId = createdA.body.data.product.id as string;

    // Owner B can use the same SKU in their own store
    const createdB = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${ownerB.token}`)
      .send({ name: 'Owner B Item', sku: 'SHARED-SKU', sellingPrice: 200 });
    expect(createdB.status).toBe(201);

    // Owner B cannot list, read, update, or delete Owner A's item
    const bList = await request(app)
      .get('/api/products')
      .set('Authorization', `Bearer ${ownerB.token}`);
    expect(bList.body.data.products).toHaveLength(1);
    expect(bList.body.data.products[0].name).toBe('Owner B Item');

    const bGet = await request(app)
      .get(`/api/products/${itemAId}`)
      .set('Authorization', `Bearer ${ownerB.token}`);
    expect(bGet.status).toBe(404);

    const bPatch = await request(app)
      .patch(`/api/products/${itemAId}`)
      .set('Authorization', `Bearer ${ownerB.token}`)
      .send({ sellingPrice: 999 });
    expect(bPatch.status).toBe(404);

    const bDelete = await request(app)
      .delete(`/api/products/${itemAId}`)
      .set('Authorization', `Bearer ${ownerB.token}`);
    expect(bDelete.status).toBe(404);
  });
});
