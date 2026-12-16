import { Router, type Response } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import {
  calculateOrderTotals,
  derivePaymentStatus,
  roundMoney,
  type ApiResponse,
  type InvoiceData,
  type Order,
  type OrderDetailResponse,
  type Payment,
} from '@ezbiz/types';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { ContactModel, type IContactDocument } from '../models/Contact';
import { OrderModel, type IOrderItemSubdoc } from '../models/Order';
import { PaymentModel } from '../models/Payment';
import { ProductModel } from '../models/Product';
import { buildInvoiceData } from '../services/invoiceService';
import { deductStockForOrder, restoreStockForOrder } from '../services/stockService';
import {
  allocateNextOrderNumber,
  escapeRegex,
  resolveActiveBusiness,
  resolveActiveBusinessId,
} from '../utils/businessScope';
import { logger } from '../utils/logger';

const router = Router();

const orderItemInputSchema = z.object({
  productId: z.string().trim().min(1, 'Product ID is required'),
  quantity: z
    .number({ invalid_type_error: 'Quantity must be a number' })
    .positive('Quantity must be greater than 0'),
  unitPrice: z
    .number({ invalid_type_error: 'Unit price must be a number' })
    .min(0, 'Unit price cannot be negative')
    .optional(),
  discount: z
    .number({ invalid_type_error: 'Discount must be a number' })
    .min(0, 'Item discount cannot be negative')
    .optional(),
});

const paymentMethodSchema = z.enum([
  'cash',
  'bank_transfer',
  'card',
  'jazzcash',
  'easypaisa',
  'other',
]);

const recordPaymentSchema = z.object({
  amount: z
    .number({ invalid_type_error: 'Payment amount must be a number' })
    .positive('Payment amount must be greater than 0'),
  method: paymentMethodSchema.optional().default('cash'),
  reference: z.string().trim().max(120, 'Reference cannot exceed 120 characters').optional(),
  notes: z.string().trim().max(500, 'Notes cannot exceed 500 characters').optional(),
  paidAt: z.string().datetime().optional(),
});

const createOrderSchema = z.object({
  contactId: z.string().trim().optional(),
  items: z.array(orderItemInputSchema).min(1, 'Order must contain at least one item'),
  discountType: z.enum(['fixed', 'percent']).optional().default('fixed'),
  discountValue: z
    .number({ invalid_type_error: 'Discount must be a number' })
    .min(0, 'Discount cannot be negative')
    .optional()
    .default(0),
  taxRate: z
    .number({ invalid_type_error: 'Tax rate must be a number' })
    .min(0, 'Tax rate cannot be negative')
    .max(100, 'Tax rate cannot exceed 100%')
    .optional()
    .default(0),
  notes: z.string().trim().max(1000, 'Order notes cannot exceed 1000 characters').optional(),
  status: z.enum(['pending', 'completed']).optional().default('pending'),
  initialPayment: recordPaymentSchema.optional(),
});

const updateOrderSchema = z
  .object({
    contactId: z.string().trim().nullable().optional(),
    items: z.array(orderItemInputSchema).min(1, 'Order must contain at least one item').optional(),
    discountType: z.enum(['fixed', 'percent']).optional(),
    discountValue: z.number().min(0, 'Discount cannot be negative').optional(),
    taxRate: z.number().min(0).max(100).optional(),
    notes: z.string().trim().max(1000).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one order field must be provided for update.',
  });

const updateStatusSchema = z.object({
  status: z.enum(['pending', 'completed', 'cancelled']),
  reason: z.string().trim().max(300).optional(),
});

async function resolveOrderItemsAndTotals(params: {
  businessId: mongoose.Types.ObjectId;
  ownerId: string;
  rawItems: z.infer<typeof orderItemInputSchema>[];
  discountType: 'fixed' | 'percent';
  discountValue: number;
  taxRate: number;
  paidAmount?: number;
}) {
  const { businessId, ownerId, rawItems, discountType, discountValue, taxRate, paidAmount } = params;

  const uniqueProductIds = Array.from(new Set(rawItems.map((item) => item.productId)));
  for (const id of uniqueProductIds) {
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError(404, 'PRODUCT_NOT_FOUND', 'One or more selected products were not found.');
    }
  }

  const products = await ProductModel.find({
    _id: { $in: uniqueProductIds },
    businessId,
    ownerId,
  });

  const productMap = new Map(products.map((p) => [p._id.toString(), p]));
  if (productMap.size !== uniqueProductIds.length) {
    throw new AppError(404, 'PRODUCT_NOT_FOUND', 'One or more selected products were not found.');
  }

  const resolvedInputs = rawItems.map((raw) => {
    const product = productMap.get(raw.productId)!;
    const unitPrice = raw.unitPrice !== undefined ? raw.unitPrice : product.sellingPrice;
    return {
      product,
      quantity: roundMoney(raw.quantity),
      unitPrice: roundMoney(unitPrice),
      discount: roundMoney(raw.discount ?? 0),
    };
  });

  const totals = calculateOrderTotals({
    items: resolvedInputs.map((i) => ({
      quantity: i.quantity,
      unitPrice: i.unitPrice,
      discount: i.discount,
    })),
    discountType,
    discountValue,
    taxRate,
    paidAmount: paidAmount ?? 0,
  });

  const subdocs: IOrderItemSubdoc[] = resolvedInputs.map((entry, idx) => ({
    productId: entry.product._id as mongoose.Types.ObjectId,
    productName: entry.product.name,
    sku: entry.product.sku || undefined,
    unit: entry.product.unit || 'pcs',
    quantity: totals.items[idx].quantity,
    unitPrice: totals.items[idx].unitPrice,
    discount: totals.items[idx].discount,
    lineTotal: totals.items[idx].lineTotal,
    trackStock: Boolean(entry.product.trackStock),
  }));

  return { subdocs, totals };
}

async function resolveOptionalContact(
  businessId: mongoose.Types.ObjectId,
  ownerId: string,
  contactId?: string
): Promise<IContactDocument | null> {
  if (!contactId) return null;
  if (!mongoose.Types.ObjectId.isValid(contactId)) {
    throw new AppError(404, 'CONTACT_NOT_FOUND', 'Selected contact was not found.');
  }
  const contact = await ContactModel.findOne({
    _id: contactId,
    businessId,
    ownerId,
  });
  if (!contact) {
    throw new AppError(404, 'CONTACT_NOT_FOUND', 'Selected contact was not found.');
  }
  return contact;
}

router.get(
  '/',
  requireAuth,
  async (
    req: AuthenticatedRequest,
    res: Response<ApiResponse<{ orders: Order[] }>>,
    next
  ) => {
    try {
      const userId = req.user?.id || req.userId!;
      const businessId = await resolveActiveBusinessId(userId);

      const filter: Record<string, unknown> = {
        businessId,
        ownerId: userId,
      };

      const status = typeof req.query.status === 'string' ? req.query.status.toLowerCase() : 'all';
      if (status === 'pending' || status === 'completed' || status === 'cancelled') {
        filter.status = status;
      }

      const paymentStatus =
        typeof req.query.paymentStatus === 'string' ? req.query.paymentStatus.toLowerCase() : 'all';
      if (paymentStatus === 'unpaid' || paymentStatus === 'partial' || paymentStatus === 'paid') {
        filter.paymentStatus = paymentStatus;
      }

      const contactId = typeof req.query.contactId === 'string' ? req.query.contactId.trim() : '';
      if (contactId) {
        if (!mongoose.Types.ObjectId.isValid(contactId)) {
          res.status(200).json({ success: true, data: { orders: [] } });
          return;
        }
        filter.contactId = contactId;
      }

      const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
      if (search) {
        const regex = new RegExp(escapeRegex(search), 'i');
        filter.$or = [{ orderNumber: regex }, { contactName: regex }, { contactPhone: regex }];
      }

      const orders = await OrderModel.find(filter).sort({ createdAt: -1 });
      res.status(200).json({
        success: true,
        data: {
          orders: orders.map((o) => o.toSafeOrder()),
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/:id',
  requireAuth,
  async (
    req: AuthenticatedRequest,
    res: Response<ApiResponse<OrderDetailResponse>>,
    next
  ) => {
    try {
      const userId = req.user?.id || req.userId!;
      const orderId = String(req.params.id);
      if (!mongoose.Types.ObjectId.isValid(orderId)) {
        throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found.');
      }

      const businessId = await resolveActiveBusinessId(userId);
      const order = await OrderModel.findOne({
        _id: orderId,
        businessId,
        ownerId: userId,
      });

      if (!order) {
        throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found.');
      }

      const [payments, contact] = await Promise.all([
        PaymentModel.find({ businessId, ownerId: userId, orderId: order._id }).sort({ paidAt: -1 }),
        order.contactId
          ? ContactModel.findOne({ _id: order.contactId, businessId, ownerId: userId })
          : Promise.resolve(null),
      ]);

      res.status(200).json({
        success: true,
        data: {
          order: order.toSafeOrder(),
          payments: payments.map((p) => p.toSafePayment()),
          contact: contact ? contact.toSafeContact() : null,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/:id/invoice',
  requireAuth,
  async (
    req: AuthenticatedRequest,
    res: Response<ApiResponse<{ invoice: InvoiceData }>>,
    next
  ) => {
    try {
      const userId = req.user?.id || req.userId!;
      const orderId = String(req.params.id);
      if (!mongoose.Types.ObjectId.isValid(orderId)) {
        throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found.');
      }

      const business = await resolveActiveBusiness(userId);
      const businessId = business._id as mongoose.Types.ObjectId;

      const order = await OrderModel.findOne({
        _id: orderId,
        businessId,
        ownerId: userId,
      });

      if (!order) {
        throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found.');
      }

      const [payments, contact] = await Promise.all([
        PaymentModel.find({ businessId, ownerId: userId, orderId: order._id }).sort({ paidAt: -1 }),
        order.contactId
          ? ContactModel.findOne({ _id: order.contactId, businessId, ownerId: userId })
          : Promise.resolve(null),
      ]);

      const invoice = buildInvoiceData({
        business: business.toSafeBusiness(),
        order: order.toSafeOrder(),
        payments: payments.map((p) => p.toSafePayment()),
        contact: contact ? contact.toSafeContact() : null,
      });

      res.status(200).json({
        success: true,
        data: { invoice },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/',
  requireAuth,
  async (
    req: AuthenticatedRequest,
    res: Response<ApiResponse<{ order: Order; payment?: Payment }>>,
    next
  ) => {
    try {
      const parsed = createOrderSchema.parse(req.body);
      const userId = req.user?.id || req.userId!;
      const businessId = await resolveActiveBusinessId(userId);

      const contact = await resolveOptionalContact(businessId, userId, parsed.contactId);

      const { subdocs, totals } = await resolveOrderItemsAndTotals({
        businessId,
        ownerId: userId,
        rawItems: parsed.items,
        discountType: parsed.discountType,
        discountValue: parsed.discountValue,
        taxRate: parsed.taxRate,
        paidAmount: 0,
      });

      let initialPaidAmount = 0;
      if (parsed.initialPayment) {
        initialPaidAmount = roundMoney(parsed.initialPayment.amount);
        if (initialPaidAmount > totals.totalAmount) {
          throw new AppError(
            409,
            'OVERPAYMENT_NOT_ALLOWED',
            `Initial payment (${initialPaidAmount}) cannot exceed order total (${totals.totalAmount}).`
          );
        }
      }

      const orderId = new mongoose.Types.ObjectId();
      const orderNumber = await allocateNextOrderNumber(businessId);
      const isCompleted = parsed.status === 'completed';

      if (isCompleted) {
        await deductStockForOrder({
          businessId,
          ownerId: userId,
          orderId,
          orderNumber,
          items: subdocs,
        });
      }

      const balanceDue = roundMoney(Math.max(0, totals.totalAmount - initialPaidAmount));
      const paymentStatus = derivePaymentStatus(totals.totalAmount, initialPaidAmount);

      let createdOrder;
      try {
        createdOrder = await OrderModel.create({
          _id: orderId,
          businessId,
          ownerId: userId,
          orderNumber,
          contactId: contact?._id,
          contactName: contact?.name,
          contactPhone: contact?.phone,
          items: subdocs,
          subtotal: totals.subtotal,
          discountType: totals.discountType,
          discountValue: totals.discountValue,
          discountAmount: totals.discountAmount,
          taxRate: totals.taxRate,
          taxAmount: totals.taxAmount,
          totalAmount: totals.totalAmount,
          paidAmount: initialPaidAmount,
          balanceDue,
          status: parsed.status,
          paymentStatus,
          stockDeducted: isCompleted,
          notes: parsed.notes || undefined,
          completedAt: isCompleted ? new Date() : undefined,
        });
      } catch (createErr) {
        if (isCompleted) {
          await restoreStockForOrder({
            businessId,
            ownerId: userId,
            orderId,
            orderNumber,
            items: subdocs,
            reason: `Rollback failed creation of ${orderNumber}`,
          });
        }
        throw createErr;
      }

      let createdPayment: Payment | undefined;
      if (parsed.initialPayment && initialPaidAmount > 0) {
        const paymentDoc = await PaymentModel.create({
          businessId,
          ownerId: userId,
          orderId: createdOrder._id,
          orderNumber,
          contactId: contact?._id,
          contactName: contact?.name,
          amount: initialPaidAmount,
          method: parsed.initialPayment.method,
          reference: parsed.initialPayment.reference || undefined,
          notes: parsed.initialPayment.notes || undefined,
          paidAt: parsed.initialPayment.paidAt ? new Date(parsed.initialPayment.paidAt) : new Date(),
        });
        createdPayment = paymentDoc.toSafePayment();
      }

      logger.info('Order created', {
        userId,
        businessId: businessId.toString(),
        orderId: createdOrder._id.toString(),
        orderNumber,
        status: createdOrder.status,
      });

      res.status(201).json({
        success: true,
        data: {
          order: createdOrder.toSafeOrder(),
          ...(createdPayment ? { payment: createdPayment } : {}),
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/:id',
  requireAuth,
  async (
    req: AuthenticatedRequest,
    res: Response<ApiResponse<{ order: Order }>>,
    next
  ) => {
    try {
      const userId = req.user?.id || req.userId!;
      const orderId = String(req.params.id);
      if (!mongoose.Types.ObjectId.isValid(orderId)) {
        throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found.');
      }

      const parsed = updateOrderSchema.parse(req.body);
      const businessId = await resolveActiveBusinessId(userId);

      const order = await OrderModel.findOne({
        _id: orderId,
        businessId,
        ownerId: userId,
      });

      if (!order) {
        throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found.');
      }

      if (order.status !== 'pending') {
        throw new AppError(
          409,
          'ORDER_NOT_EDITABLE',
          `Cannot edit an order that is already ${order.status}.`
        );
      }

      if (parsed.contactId !== undefined) {
        if (parsed.contactId === null || parsed.contactId === '') {
          order.contactId = undefined;
          order.contactName = undefined;
          order.contactPhone = undefined;
        } else {
          const contact = await resolveOptionalContact(businessId, userId, parsed.contactId);
          order.contactId = contact?._id as mongoose.Types.ObjectId | undefined;
          order.contactName = contact?.name;
          order.contactPhone = contact?.phone;
        }
      }

      const nextDiscountType = parsed.discountType ?? order.discountType;
      const nextDiscountValue = parsed.discountValue ?? order.discountValue;
      const nextTaxRate = parsed.taxRate ?? order.taxRate;

      const rawItems = parsed.items
        ? parsed.items
        : order.items.map((item) => ({
            productId: item.productId.toString(),
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            discount: item.discount,
          }));

      const { subdocs, totals } = await resolveOrderItemsAndTotals({
        businessId,
        ownerId: userId,
        rawItems,
        discountType: nextDiscountType,
        discountValue: nextDiscountValue,
        taxRate: nextTaxRate,
        paidAmount: order.paidAmount,
      });

      if (totals.totalAmount < order.paidAmount) {
        throw new AppError(
          409,
          'INVALID_ORDER_TOTAL',
          `Updated total (${totals.totalAmount}) cannot be less than already paid amount (${order.paidAmount}).`
        );
      }

      order.items = subdocs;
      order.subtotal = totals.subtotal;
      order.discountType = totals.discountType;
      order.discountValue = totals.discountValue;
      order.discountAmount = totals.discountAmount;
      order.taxRate = totals.taxRate;
      order.taxAmount = totals.taxAmount;
      order.totalAmount = totals.totalAmount;
      order.balanceDue = totals.balanceDue;
      order.paymentStatus = totals.paymentStatus;
      if (parsed.notes !== undefined) {
        order.notes = parsed.notes || undefined;
      }

      await order.save();

      res.status(200).json({
        success: true,
        data: { order: order.toSafeOrder() },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/:id/status',
  requireAuth,
  async (
    req: AuthenticatedRequest,
    res: Response<ApiResponse<{ order: Order }>>,
    next
  ) => {
    try {
      const userId = req.user?.id || req.userId!;
      const orderId = String(req.params.id);
      if (!mongoose.Types.ObjectId.isValid(orderId)) {
        throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found.');
      }

      const parsed = updateStatusSchema.parse(req.body);
      const businessId = await resolveActiveBusinessId(userId);

      const order = await OrderModel.findOne({
        _id: orderId,
        businessId,
        ownerId: userId,
      });

      if (!order) {
        throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found.');
      }

      const current = order.status;
      const target = parsed.status;

      const allowed =
        (current === 'pending' && (target === 'completed' || target === 'cancelled')) ||
        (current === 'completed' && target === 'cancelled');

      if (!allowed) {
        throw new AppError(
          409,
          'INVALID_STATUS_TRANSITION',
          `Cannot transition order from "${current}" to "${target}".`
        );
      }

      if (target === 'completed') {
        await deductStockForOrder({
          businessId,
          ownerId: userId,
          orderId: order._id as mongoose.Types.ObjectId,
          orderNumber: order.orderNumber,
          items: order.items,
        });

        order.status = 'completed';
        order.stockDeducted = true;
        order.completedAt = new Date();
        try {
          await order.save();
        } catch (saveErr) {
          await restoreStockForOrder({
            businessId,
            ownerId: userId,
            orderId: order._id as mongoose.Types.ObjectId,
            orderNumber: order.orderNumber,
            items: order.items,
            reason: `Rollback failed completion of ${order.orderNumber}`,
          });
          throw saveErr;
        }
      } else if (target === 'cancelled') {
        if (order.stockDeducted) {
          await restoreStockForOrder({
            businessId,
            ownerId: userId,
            orderId: order._id as mongoose.Types.ObjectId,
            orderNumber: order.orderNumber,
            items: order.items,
            reason: parsed.reason || `Order ${order.orderNumber} cancelled`,
          });
        }
        order.status = 'cancelled';
        order.stockDeducted = false;
        order.cancelledAt = new Date();
        await order.save();
      }

      logger.info('Order status updated', {
        userId,
        businessId: businessId.toString(),
        orderId: order._id.toString(),
        from: current,
        to: target,
      });

      res.status(200).json({
        success: true,
        data: { order: order.toSafeOrder() },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:id/payments',
  requireAuth,
  async (
    req: AuthenticatedRequest,
    res: Response<ApiResponse<{ order: Order; payment: Payment }>>,
    next
  ) => {
    try {
      const userId = req.user?.id || req.userId!;
      const orderId = String(req.params.id);
      if (!mongoose.Types.ObjectId.isValid(orderId)) {
        throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found.');
      }

      const parsed = recordPaymentSchema.parse(req.body);
      const amount = roundMoney(parsed.amount);
      if (amount <= 0) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Payment amount must be greater than 0.');
      }

      const businessId = await resolveActiveBusinessId(userId);
      const order = await OrderModel.findOne({
        _id: orderId,
        businessId,
        ownerId: userId,
      });

      if (!order) {
        throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found.');
      }

      if (order.status === 'cancelled') {
        throw new AppError(
          409,
          'ORDER_CANCELLED',
          'Cannot record payment for a cancelled order.'
        );
      }

      if (order.balanceDue <= 0) {
        throw new AppError(
          409,
          'ORDER_ALREADY_PAID',
          'This order is already fully paid.'
        );
      }

      if (amount > roundMoney(order.balanceDue)) {
        throw new AppError(
          409,
          'OVERPAYMENT_NOT_ALLOWED',
          `Payment amount (${amount}) exceeds remaining balance (${order.balanceDue}).`
        );
      }

      const newPaidAmount = roundMoney(order.paidAmount + amount);
      const newBalanceDue = roundMoney(Math.max(0, order.totalAmount - newPaidAmount));
      const newPaymentStatus = derivePaymentStatus(order.totalAmount, newPaidAmount);

      const updatedOrder = await OrderModel.findOneAndUpdate(
        {
          _id: order._id,
          businessId,
          ownerId: userId,
          status: { $ne: 'cancelled' },
          balanceDue: { $gte: amount },
        },
        {
          $set: {
            paidAmount: newPaidAmount,
            balanceDue: newBalanceDue,
            paymentStatus: newPaymentStatus,
          },
        },
        { new: true }
      );

      if (!updatedOrder) {
        throw new AppError(
          409,
          'OVERPAYMENT_NOT_ALLOWED',
          'Order balance changed concurrently. Refresh and try again.'
        );
      }

      const payment = await PaymentModel.create({
        businessId,
        ownerId: userId,
        orderId: updatedOrder._id,
        orderNumber: updatedOrder.orderNumber,
        contactId: updatedOrder.contactId,
        contactName: updatedOrder.contactName,
        amount,
        method: parsed.method,
        reference: parsed.reference || undefined,
        notes: parsed.notes || undefined,
        paidAt: parsed.paidAt ? new Date(parsed.paidAt) : new Date(),
      });

      logger.info('Payment recorded', {
        userId,
        businessId: businessId.toString(),
        orderId: updatedOrder._id.toString(),
        paymentId: payment._id.toString(),
        amount,
      });

      res.status(201).json({
        success: true,
        data: {
          order: updatedOrder.toSafeOrder(),
          payment: payment.toSafePayment(),
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
