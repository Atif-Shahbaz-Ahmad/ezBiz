import { Router, type Response } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import {
  roundMoney,
  type ApiResponse,
  type Contact,
  type ContactDetailResponse,
  type ContactSummary,
} from '@ezbiz/types';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { ContactModel } from '../models/Contact';
import { OrderModel } from '../models/Order';
import { PaymentModel } from '../models/Payment';
import { escapeRegex, resolveActiveBusinessId } from '../utils/businessScope';
import { logger } from '../utils/logger';

const router = Router();

const contactTypeSchema = z.enum(['customer', 'vendor', 'both']);

const phoneRegex = /^[+\d][\d\s()-]{5,24}$/;

const createContactSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Contact name is required')
    .max(120, 'Contact name cannot exceed 120 characters'),
  type: contactTypeSchema.optional().default('customer'),
  phone: z
    .string()
    .trim()
    .max(30, 'Phone number cannot exceed 30 characters')
    .refine((v) => v === '' || phoneRegex.test(v), 'Please provide a valid phone number')
    .optional(),
  email: z
    .string()
    .trim()
    .max(160, 'Email cannot exceed 160 characters')
    .refine(
      (v) => v === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),
      'Please provide a valid email address'
    )
    .optional(),
  company: z.string().trim().max(120, 'Company cannot exceed 120 characters').optional(),
  address: z.string().trim().max(300, 'Address cannot exceed 300 characters').optional(),
  notes: z.string().trim().max(1000, 'Notes cannot exceed 1000 characters').optional(),
  tags: z
    .array(z.string().trim().min(1).max(30))
    .max(15, 'Cannot exceed 15 tags')
    .optional(),
});

const updateContactSchema = createContactSchema
  .partial()
  .extend({
    isArchived: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one contact field must be provided for update.',
  });

async function computeSummariesForBusiness(
  businessId: mongoose.Types.ObjectId,
  contactIds?: mongoose.Types.ObjectId[]
): Promise<Map<string, ContactSummary>> {
  const match: Record<string, unknown> = {
    businessId,
    contactId: contactIds ? { $in: contactIds } : { $ne: null },
  };

  const rows = await OrderModel.aggregate<{
    _id: mongoose.Types.ObjectId;
    totalOrders: number;
    completedOrders: number;
    totalBilled: number;
    totalPaid: number;
    balanceDue: number;
  }>([
    { $match: match },
    {
      $group: {
        _id: '$contactId',
        totalOrders: { $sum: 1 },
        completedOrders: {
          $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] },
        },
        totalBilled: {
          $sum: { $cond: [{ $ne: ['$status', 'cancelled'] }, '$totalAmount', 0] },
        },
        totalPaid: {
          $sum: { $cond: [{ $ne: ['$status', 'cancelled'] }, '$paidAmount', 0] },
        },
        balanceDue: {
          $sum: { $cond: [{ $ne: ['$status', 'cancelled'] }, '$balanceDue', 0] },
        },
      },
    },
  ]);

  const map = new Map<string, ContactSummary>();
  for (const row of rows) {
    if (!row._id) continue;
    map.set(row._id.toString(), {
      totalOrders: row.totalOrders,
      completedOrders: row.completedOrders,
      totalBilled: roundMoney(row.totalBilled),
      totalPaid: roundMoney(row.totalPaid),
      balanceDue: roundMoney(row.balanceDue),
    });
  }
  return map;
}

function emptySummary(): ContactSummary {
  return {
    totalOrders: 0,
    completedOrders: 0,
    totalBilled: 0,
    totalPaid: 0,
    balanceDue: 0,
  };
}

router.get(
  '/',
  requireAuth,
  async (
    req: AuthenticatedRequest,
    res: Response<ApiResponse<{ contacts: Contact[] }>>,
    next
  ) => {
    try {
      const userId = req.user?.id || req.userId!;
      const businessId = await resolveActiveBusinessId(userId);

      const filter: Record<string, unknown> = {
        businessId,
        ownerId: userId,
      };

      const archived =
        typeof req.query.archived === 'string' ? req.query.archived.toLowerCase() : 'false';
      if (archived === 'true') {
        filter.isArchived = true;
      } else if (archived === 'false') {
        filter.isArchived = false;
      }

      const type = typeof req.query.type === 'string' ? req.query.type.toLowerCase() : 'all';
      if (type === 'customer') {
        filter.type = { $in: ['customer', 'both'] };
      } else if (type === 'vendor') {
        filter.type = { $in: ['vendor', 'both'] };
      } else if (type === 'both') {
        filter.type = 'both';
      }

      const tag = typeof req.query.tag === 'string' ? req.query.tag.trim() : '';
      if (tag) {
        filter.tags = new RegExp(`^${escapeRegex(tag)}$`, 'i');
      }

      const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
      if (search) {
        const regex = new RegExp(escapeRegex(search), 'i');
        filter.$or = [{ name: regex }, { phone: regex }, { company: regex }, { tags: regex }];
      }

      const contacts = await ContactModel.find(filter).sort({ createdAt: -1 });
      const summaries = await computeSummariesForBusiness(
        businessId,
        contacts.map((c) => c._id as mongoose.Types.ObjectId)
      );

      res.status(200).json({
        success: true,
        data: {
          contacts: contacts.map((c) => ({
            ...c.toSafeContact(),
            summary: summaries.get(c._id.toString()) ?? emptySummary(),
          })),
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
    res: Response<ApiResponse<ContactDetailResponse>>,
    next
  ) => {
    try {
      const userId = req.user?.id || req.userId!;
      const contactId = String(req.params.id);
      if (!mongoose.Types.ObjectId.isValid(contactId)) {
        throw new AppError(404, 'CONTACT_NOT_FOUND', 'Contact not found.');
      }

      const businessId = await resolveActiveBusinessId(userId);
      const contact = await ContactModel.findOne({
        _id: contactId,
        businessId,
        ownerId: userId,
      });

      if (!contact) {
        throw new AppError(404, 'CONTACT_NOT_FOUND', 'Contact not found.');
      }

      const [summaries, orders, payments] = await Promise.all([
        computeSummariesForBusiness(businessId, [contact._id as mongoose.Types.ObjectId]),
        OrderModel.find({ businessId, ownerId: userId, contactId: contact._id })
          .sort({ createdAt: -1 })
          .limit(50),
        PaymentModel.find({ businessId, ownerId: userId, contactId: contact._id })
          .sort({ paidAt: -1 })
          .limit(50),
      ]);

      const summary = summaries.get(contact._id.toString()) ?? emptySummary();

      res.status(200).json({
        success: true,
        data: {
          contact: {
            ...contact.toSafeContact(),
            summary,
          },
          summary,
          orders: orders.map((o) => o.toSafeOrder()),
          payments: payments.map((p) => p.toSafePayment()),
        },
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
    res: Response<ApiResponse<{ contact: Contact }>>,
    next
  ) => {
    try {
      const parsed = createContactSchema.parse(req.body);
      const userId = req.user?.id || req.userId!;
      const businessId = await resolveActiveBusinessId(userId);

      const contact = await ContactModel.create({
        businessId,
        ownerId: userId,
        name: parsed.name,
        type: parsed.type,
        phone: parsed.phone || undefined,
        email: parsed.email ? parsed.email.toLowerCase() : undefined,
        company: parsed.company || undefined,
        address: parsed.address || undefined,
        notes: parsed.notes || undefined,
        tags: parsed.tags || [],
        isArchived: false,
      });

      logger.info('Contact created', {
        userId,
        businessId: businessId.toString(),
        contactId: contact._id.toString(),
      });

      res.status(201).json({
        success: true,
        data: {
          contact: {
            ...contact.toSafeContact(),
            summary: emptySummary(),
          },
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
    res: Response<ApiResponse<{ contact: Contact }>>,
    next
  ) => {
    try {
      const userId = req.user?.id || req.userId!;
      const contactId = String(req.params.id);
      if (!mongoose.Types.ObjectId.isValid(contactId)) {
        throw new AppError(404, 'CONTACT_NOT_FOUND', 'Contact not found.');
      }

      const parsed = updateContactSchema.parse(req.body);
      const businessId = await resolveActiveBusinessId(userId);

      const contact = await ContactModel.findOne({
        _id: contactId,
        businessId,
        ownerId: userId,
      });

      if (!contact) {
        throw new AppError(404, 'CONTACT_NOT_FOUND', 'Contact not found.');
      }

      if (parsed.name !== undefined) contact.name = parsed.name;
      if (parsed.type !== undefined) contact.type = parsed.type;
      if (parsed.phone !== undefined) contact.phone = parsed.phone || undefined;
      if (parsed.email !== undefined) {
        contact.email = parsed.email ? parsed.email.toLowerCase() : undefined;
      }
      if (parsed.company !== undefined) contact.company = parsed.company || undefined;
      if (parsed.address !== undefined) contact.address = parsed.address || undefined;
      if (parsed.notes !== undefined) contact.notes = parsed.notes || undefined;
      if (parsed.tags !== undefined) contact.tags = parsed.tags;
      if (parsed.isArchived !== undefined) contact.isArchived = parsed.isArchived;

      await contact.save();

      const summaries = await computeSummariesForBusiness(businessId, [
        contact._id as mongoose.Types.ObjectId,
      ]);

      logger.info('Contact updated', {
        userId,
        businessId: businessId.toString(),
        contactId: contact._id.toString(),
      });

      res.status(200).json({
        success: true,
        data: {
          contact: {
            ...contact.toSafeContact(),
            summary: summaries.get(contact._id.toString()) ?? emptySummary(),
          },
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.delete(
  '/:id',
  requireAuth,
  async (
    req: AuthenticatedRequest,
    res: Response<ApiResponse<{ deleted: boolean; archived?: boolean; id: string }>>,
    next
  ) => {
    try {
      const userId = req.user?.id || req.userId!;
      const contactId = String(req.params.id);
      if (!mongoose.Types.ObjectId.isValid(contactId)) {
        throw new AppError(404, 'CONTACT_NOT_FOUND', 'Contact not found.');
      }

      const businessId = await resolveActiveBusinessId(userId);
      const contact = await ContactModel.findOne({
        _id: contactId,
        businessId,
        ownerId: userId,
      });

      if (!contact) {
        throw new AppError(404, 'CONTACT_NOT_FOUND', 'Contact not found.');
      }

      const hasOrders = await OrderModel.exists({
        businessId,
        ownerId: userId,
        contactId: contact._id,
      });

      if (hasOrders) {
        throw new AppError(
          409,
          'CONTACT_HAS_ORDERS',
          'This contact has linked orders. Archive the contact instead of deleting it.'
        );
      }

      await ContactModel.deleteOne({ _id: contact._id, businessId, ownerId: userId });

      res.status(200).json({
        success: true,
        data: {
          deleted: true,
          id: contactId,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
