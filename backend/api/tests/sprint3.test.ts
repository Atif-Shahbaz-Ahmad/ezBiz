import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { calculateOrderTotals, roundMoney } from '@ezbiz/types';
import { createApp } from '../src/app';
import { BusinessModel } from '../src/models/Business';
import { ContactModel } from '../src/models/Contact';
import { OrderModel } from '../src/models/Order';
import { PaymentModel } from '../src/models/Payment';
import { ProductModel } from '../src/models/Product';
import { StockMovementModel } from '../src/models/StockMovement';
import { UserModel } from '../src/models/User';

let mongoServer: MongoMemoryServer | undefined;
const app = createApp();

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = 'test-jwt-secret-for-sprint3-vitest';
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
  await Promise.all([
    StockMovementModel.deleteMany({}),
    PaymentModel.deleteMany({}),
    OrderModel.deleteMany({}),
    ContactModel.deleteMany({}),
    ProductModel.deleteMany({}),
    BusinessModel.deleteMany({}),
    UserModel.deleteMany({}),
  ]);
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

describe('Sprint 3 — Deterministic Calculations', () => {
  it('computes line totals, item discounts, percentage/fixed order discounts, tax, and balances accurately', () => {
    const result = calculateOrderTotals({
      items: [
        { quantity: 2, unitPrice: 150.5, discount: 10 }, // 301 - 10 = 291
        { quantity: 3, unitPrice: 99.99 }, // 299.97
      ],
      discountType: 'percent',
      discountValue: 10, // 10% of 590.97 = 59.10
      taxRate: 17, // 17% of 531.87 = 90.42
      paidAmount: 200,
    });

    expect(result.subtotal).toBe(590.97);
    expect(result.discountAmount).toBe(59.1);
    expect(result.taxableAmount).toBe(531.87);
    expect(result.taxAmount).toBe(90.42);
    expect(result.totalAmount).toBe(622.29);
    expect(result.balanceDue).toBe(422.29);
    expect(result.paymentStatus).toBe('partial');
    expect(roundMoney(1.005)).toBe(1.01);
  });
});

describe('Sprint 3 — CRM Contacts API (/api/contacts)', () => {
  it('supports create, search, filter by type/tag, edit, archive, validation, and owner isolation', async () => {
    const ownerA = await createOnboardedOwner('Owner A', 'crma@example.com', 'Store A');
    const ownerB = await createOnboardedOwner('Owner B', 'crmb@example.com', 'Store B');

    // Invalid contact payload -> 400
    const badCreate = await request(app)
      .post('/api/contacts')
      .set('Authorization', `Bearer ${ownerA.token}`)
      .send({ name: '', email: 'not-an-email' });
    expect(badCreate.status).toBe(400);
    expect(badCreate.body.error.code).toBe('VALIDATION_ERROR');

    // Create customer and vendor
    const custRes = await request(app)
      .post('/api/contacts')
      .set('Authorization', `Bearer ${ownerA.token}`)
      .send({
        name: 'Bilal Traders',
        type: 'customer',
        phone: '+92 300 9998887',
        email: 'BILAL@example.com',
        company: 'Bilal Mart',
        tags: ['VIP', 'Wholesale', 'VIP'],
      });
    expect(custRes.status).toBe(201);
    expect(custRes.body.data.contact.email).toBe('bilal@example.com');
    expect(custRes.body.data.contact.tags).toEqual(['VIP', 'Wholesale']);
    const custId = custRes.body.data.contact.id as string;

    const vendorRes = await request(app)
      .post('/api/contacts')
      .set('Authorization', `Bearer ${ownerA.token}`)
      .send({
        name: 'Lahore Mill Suppliers',
        type: 'vendor',
        phone: '+92 321 1112223',
        tags: ['Flour'],
      });
    expect(vendorRes.status).toBe(201);

    // Filter by type=customer
    const customersList = await request(app)
      .get('/api/contacts?type=customer')
      .set('Authorization', `Bearer ${ownerA.token}`);
    expect(customersList.status).toBe(200);
    expect(customersList.body.data.contacts).toHaveLength(1);
    expect(customersList.body.data.contacts[0].name).toBe('Bilal Traders');

    // Filter by tag=vip & search
    const searchList = await request(app)
      .get('/api/contacts?tag=vip&search=Bilal')
      .set('Authorization', `Bearer ${ownerA.token}`);
    expect(searchList.body.data.contacts).toHaveLength(1);

    // Owner B cannot read or update Owner A's contact
    const bGet = await request(app)
      .get(`/api/contacts/${custId}`)
      .set('Authorization', `Bearer ${ownerB.token}`);
    expect(bGet.status).toBe(404);

    // Update & Archive
    const patchRes = await request(app)
      .patch(`/api/contacts/${custId}`)
      .set('Authorization', `Bearer ${ownerA.token}`)
      .send({ company: 'Bilal Supermart', isArchived: true });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.contact.company).toBe('Bilal Supermart');
    expect(patchRes.body.data.contact.isArchived).toBe(true);

    // Archived hidden by default, shown with ?archived=true
    const activeOnly = await request(app)
      .get('/api/contacts')
      .set('Authorization', `Bearer ${ownerA.token}`);
    expect(activeOnly.body.data.contacts).toHaveLength(1);

    const archivedOnly = await request(app)
      .get('/api/contacts?archived=true')
      .set('Authorization', `Bearer ${ownerA.token}`);
    expect(archivedOnly.body.data.contacts).toHaveLength(1);
    expect(archivedOnly.body.data.contacts[0].id).toBe(custId);
  });
});

describe('Sprint 3 — Orders, Invoicing, Payments & Inventory Sync', () => {
  it('handles full order lifecycle, partial/full payments, invoice generation, atomic stock deduction & cancel restore', async () => {
    const owner = await createOnboardedOwner('Shop Owner', 'shop@example.com', 'Barakah Mart');

    // Create contact & two products (1 tracked with reorderLevel 5, 1 tracked with insufficient stock)
    const contactRes = await request(app)
      .post('/api/contacts')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ name: 'Ayesha Khan', type: 'customer', phone: '+92 333 4445556' });
    const contactId = contactRes.body.data.contact.id as string;

    const riceRes = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        name: 'Basmati Rice 5kg',
        sku: 'RICE-5',
        sellingPrice: 1000,
        costPrice: 800,
        unit: 'bag',
        stockQuantity: 10,
        reorderLevel: 5,
        trackStock: true,
      });
    expect(riceRes.status).toBe(201);
    const riceId = riceRes.body.data.product.id as string;

    const oilRes = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        name: 'Cooking Oil 1L',
        sku: 'OIL-1',
        sellingPrice: 500,
        unit: 'btl',
        stockQuantity: 3,
        reorderLevel: 4,
        trackStock: true,
      });
    const oilId = oilRes.body.data.product.id as string;

    // 1. Create pending order: 2 Rice (2000) + 1 Oil (500) = 2500 subtotal, 100 fixed discount, 10% tax -> 2400 * 1.1 = 2640
    const orderRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        contactId,
        items: [
          { productId: riceId, quantity: 2 },
          { productId: oilId, quantity: 1 },
        ],
        discountType: 'fixed',
        discountValue: 100,
        taxRate: 10,
        status: 'pending',
      });
    expect(orderRes.status).toBe(201);
    const order = orderRes.body.data.order;
    expect(order.orderNumber).toBe('ORD-0001');
    expect(order.subtotal).toBe(2500);
    expect(order.discountAmount).toBe(100);
    expect(order.taxAmount).toBe(240);
    expect(order.totalAmount).toBe(2640);
    expect(order.balanceDue).toBe(2640);
    expect(order.status).toBe('pending');
    expect(order.paymentStatus).toBe('unpaid');
    expect(order.stockDeducted).toBe(false);

    // Edit pending order: increase rice qty to 6 (which will leave 10-6=4 <= reorderLevel 5 after completion!)
    const editRes = await request(app)
      .patch(`/api/orders/${order.id}`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        items: [
          { productId: riceId, quantity: 6 },
          { productId: oilId, quantity: 1 },
        ],
        discountType: 'fixed',
        discountValue: 0,
        taxRate: 0,
      });
    expect(editRes.status).toBe(200);
    expect(editRes.body.data.order.totalAmount).toBe(6500);

    // 2. Complete order -> stock decrements atomically (Rice 10->4, Oil 3->2)
    const completeRes = await request(app)
      .patch(`/api/orders/${order.id}/status`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ status: 'completed' });
    expect(completeRes.status).toBe(200);
    expect(completeRes.body.data.order.status).toBe('completed');
    expect(completeRes.body.data.order.stockDeducted).toBe(true);

    // Cannot edit completed order
    const editCompleted = await request(app)
      .patch(`/api/orders/${order.id}`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ notes: 'Should fail' });
    expect(editCompleted.status).toBe(409);
    expect(editCompleted.body.error.code).toBe('ORDER_NOT_EDITABLE');

    // Invalid transition completed -> pending fails cleanly
    const invalidJump = await request(app)
      .patch(`/api/orders/${order.id}/status`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ status: 'pending' });
    expect(invalidJump.status).toBe(409);
    expect(invalidJump.body.error.code).toBe('INVALID_STATUS_TRANSITION');

    // Verify stock updated & low stock alert surfaced (both Rice=4<=5 and Oil=2<=4)
    const invRes = await request(app)
      .get('/api/inventory')
      .set('Authorization', `Bearer ${owner.token}`);
    expect(invRes.status).toBe(200);
    expect(invRes.body.data.lowStockCount).toBe(2);
    expect(invRes.body.data.recentMovements.length).toBeGreaterThanOrEqual(2);

    // 3. Record partial payment (2000), then reject overpayment (5000), negative payment (-10), then record remaining 4500 -> Paid
    const p1 = await request(app)
      .post(`/api/orders/${order.id}/payments`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ amount: 2000, method: 'cash' });
    expect(p1.status).toBe(201);
    expect(p1.body.data.order.paidAmount).toBe(2000);
    expect(p1.body.data.order.balanceDue).toBe(4500);
    expect(p1.body.data.order.paymentStatus).toBe('partial');

    const overpay = await request(app)
      .post(`/api/orders/${order.id}/payments`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ amount: 5000, method: 'cash' });
    expect(overpay.status).toBe(409);
    expect(overpay.body.error.code).toBe('OVERPAYMENT_NOT_ALLOWED');

    const negPay = await request(app)
      .post(`/api/orders/${order.id}/payments`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ amount: -10, method: 'cash' });
    expect(negPay.status).toBe(400);

    const p2 = await request(app)
      .post(`/api/orders/${order.id}/payments`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ amount: 4500, method: 'jazzcash', reference: 'JC-991' });
    expect(p2.status).toBe(201);
    expect(p2.body.data.order.paidAmount).toBe(6500);
    expect(p2.body.data.order.balanceDue).toBe(0);
    expect(p2.body.data.order.paymentStatus).toBe('paid');

    // Invoice endpoint returns formatted text & line items
    const invDoc = await request(app)
      .get(`/api/orders/${order.id}/invoice`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(invDoc.status).toBe(200);
    expect(invDoc.body.data.invoice.invoiceNumber).toBe('INV-0001');
    expect(invDoc.body.data.invoice.formattedText).toContain('Barakah Mart');
    expect(invDoc.body.data.invoice.formattedText).toContain('Basmati Rice 5kg');

    // Contact detail reflects order & payments
    const contactDetail = await request(app)
      .get(`/api/contacts/${contactId}`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(contactDetail.status).toBe(200);
    expect(contactDetail.body.data.summary.totalOrders).toBe(1);
    expect(contactDetail.body.data.summary.totalBilled).toBe(6500);
    expect(contactDetail.body.data.summary.totalPaid).toBe(6500);
    expect(contactDetail.body.data.summary.balanceDue).toBe(0);

    // Dashboard KPIs reflect completed order & payments
    const dashBeforeCancel = await request(app)
      .get('/api/dashboard?period=today')
      .set('Authorization', `Bearer ${owner.token}`);
    expect(dashBeforeCancel.status).toBe(200);
    expect(dashBeforeCancel.body.data.kpis.totalRevenue).toBe(6500);
    expect(dashBeforeCancel.body.data.kpis.collectedPayments).toBe(6500);
    expect(dashBeforeCancel.body.data.kpis.completedOrdersCount).toBe(1);
    expect(dashBeforeCancel.body.data.kpis.lowStockCount).toBe(2);
    expect(dashBeforeCancel.body.data.topItems[0].productName).toBe('Basmati Rice 5kg');

    // 4. Cancel completed order -> restores stock atomically (Rice 4->10, Oil 2->3) & rejects subsequent payments
    const cancelRes = await request(app)
      .patch(`/api/orders/${order.id}/status`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ status: 'cancelled', reason: 'Customer changed mind' });
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.order.status).toBe('cancelled');
    expect(cancelRes.body.data.order.stockDeducted).toBe(false);

    const riceAfterCancel = await request(app)
      .get(`/api/products/${riceId}`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(riceAfterCancel.body.data.product.stockQuantity).toBe(10);

    const oilAfterCancel = await request(app)
      .get(`/api/products/${oilId}`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(oilAfterCancel.body.data.product.stockQuantity).toBe(3);

    // Invalid transition cancelled -> completed fails
    const reviveRes = await request(app)
      .patch(`/api/orders/${order.id}/status`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ status: 'completed' });
    expect(reviveRes.status).toBe(409);

    // Contact cannot be deleted while linked to orders (409)
    const delContact = await request(app)
      .delete(`/api/contacts/${contactId}`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(delContact.status).toBe(409);
    expect(delContact.body.error.code).toBe('CONTACT_HAS_ORDERS');

    // Product cannot be deleted while referenced in orders (409)
    const delProduct = await request(app)
      .delete(`/api/products/${riceId}`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(delProduct.status).toBe(409);
    expect(delProduct.body.error.code).toBe('PRODUCT_IN_USE');
  });

  it('rolls back multi-item stock deduction atomically when a later item has insufficient stock, and supports restock/adjust', async () => {
    const owner = await createOnboardedOwner('Owner Atomic', 'atomic@example.com', 'Atomic Store');

    const p1 = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ name: 'Sugar 1kg', sellingPrice: 150, stockQuantity: 8, trackStock: true });
    const p2 = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ name: 'Tea Pack', sellingPrice: 400, stockQuantity: 2, trackStock: true });

    const p1Id = p1.body.data.product.id as string;
    const p2Id = p2.body.data.product.id as string;

    // Try to complete an order requesting 5 Sugar (ok) and 5 Tea (insufficient: only 2!)
    const failOrder = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        items: [
          { productId: p1Id, quantity: 5 },
          { productId: p2Id, quantity: 5 },
        ],
        status: 'completed',
      });
    expect(failOrder.status).toBe(409);
    expect(failOrder.body.error.code).toBe('INSUFFICIENT_STOCK');

    // Sugar stock MUST still be 8 (rolled back cleanly!) and no order created
    const sugarCheck = await request(app)
      .get(`/api/products/${p1Id}`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(sugarCheck.body.data.product.stockQuantity).toBe(8);

    const ordersList = await request(app)
      .get('/api/orders')
      .set('Authorization', `Bearer ${owner.token}`);
    expect(ordersList.body.data.orders).toHaveLength(0);

    // Restock Tea by +10 (2 -> 12)
    const restockRes = await request(app)
      .post(`/api/inventory/${p2Id}/restock`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ quantity: 10, reason: 'Supplier delivery' });
    expect(restockRes.status).toBe(200);
    expect(restockRes.body.data.product.stockQuantity).toBe(12);
    expect(restockRes.body.data.movement.type).toBe('restock');

    // Adjust Tea by -15 should fail (would become negative)
    const badAdjust = await request(app)
      .post(`/api/inventory/${p2Id}/adjust`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ delta: -15, reason: 'Damaged' });
    expect(badAdjust.status).toBe(409);
    expect(badAdjust.body.error.code).toBe('INSUFFICIENT_STOCK');

    // Valid adjust by -2 (12 -> 10)
    const okAdjust = await request(app)
      .post(`/api/inventory/${p2Id}/adjust`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ delta: -2, reason: 'Damaged packs' });
    expect(okAdjust.status).toBe(200);
    expect(okAdjust.body.data.product.stockQuantity).toBe(10);
  });
});
