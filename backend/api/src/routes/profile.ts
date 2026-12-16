import { Router, type Response } from 'express';
import { z } from 'zod';
import {
  DEFAULT_USER_PREFERENCES,
  type ApiResponse,
  type ProfileMeResponse,
  type UpdateUserProfileResponse,
} from '@ezbiz/types';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { BusinessModel } from '../models/Business';
import { UserModel } from '../models/User';
import { logger } from '../utils/logger';

const router = Router();

const phoneRegex = /^[+\d][\d\s()-]{5,24}$/;

const updateProfileSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, 'Full name must be at least 2 characters')
      .max(80, 'Full name cannot exceed 80 characters')
      .optional(),
    phoneNumber: z
      .string()
      .trim()
      .max(25, 'Phone number cannot exceed 25 characters')
      .refine(
        (val) => val === '' || phoneRegex.test(val),
        'Please provide a valid phone number'
      )
      .optional(),
    phone: z
      .string()
      .trim()
      .max(25, 'Phone number cannot exceed 25 characters')
      .refine(
        (val) => val === '' || phoneRegex.test(val),
        'Please provide a valid phone number'
      )
      .optional(),
    avatarUrl: z
      .string()
      .trim()
      .max(500, 'Avatar URL cannot exceed 500 characters')
      .refine(
        (val) =>
          val === '' ||
          /^https?:\/\/.+/i.test(val) ||
          /^\/uploads\/[a-zA-Z0-9._-]+$/.test(val),
        'Avatar URL must be a valid http(s) or /uploads/ URL'
      )
      .optional(),
    preferences: z
      .object({
        theme: z.enum(['light', 'dark', 'system']).optional(),
        language: z.enum(['en', 'ur', 'ps', 'sd', 'ar', 'hi']).optional(),
        notifications: z
          .object({
            lowStockAlerts: z.boolean().optional(),
            orderUpdates: z.boolean().optional(),
            paymentReminders: z.boolean().optional(),
            dailySummary: z.boolean().optional(),
          })
          .optional(),
        invoiceDefaults: z
          .object({
            defaultTaxRate: z.number().min(0).max(100).optional(),
            paymentTermsDays: z.number().min(0).max(365).optional(),
            invoiceFooterNote: z.string().trim().max(300).optional(),
            showLogoOnInvoice: z.boolean().optional(),
          })
          .optional(),
        biometricLockEnabled: z.boolean().optional(),
      })
      .optional(),
  })
  .refine(
    (data) =>
      data.fullName !== undefined ||
      data.phoneNumber !== undefined ||
      data.phone !== undefined ||
      data.avatarUrl !== undefined ||
      data.preferences !== undefined,
    {
      message: 'At least one profile field (fullName, phoneNumber, avatarUrl, or preferences) is required.',
    }
  );

router.get(
  '/me',
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse<ProfileMeResponse>>, next) => {
    try {
      const userId = req.user?.id || req.userId;
      const user = await UserModel.findById(userId);
      if (!user) {
        throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');
      }

      let business = null;
      if (user.activeBusinessId) {
        business = await BusinessModel.findOne({
          _id: user.activeBusinessId,
          ownerId: user._id,
        });
      }
      if (!business) {
        business = await BusinessModel.findOne({ ownerId: user._id });
      }

      res.status(200).json({
        success: true,
        data: {
          user: user.toSafeUser(),
          business: business ? business.toSafeBusiness() : null,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/me',
  requireAuth,
  async (
    req: AuthenticatedRequest,
    res: Response<ApiResponse<UpdateUserProfileResponse>>,
    next
  ) => {
    try {
      const parsed = updateProfileSchema.parse(req.body);
      const userId = req.user?.id || req.userId;

      const user = await UserModel.findById(userId);
      if (!user) {
        throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');
      }

      if (parsed.fullName !== undefined) {
        user.fullName = parsed.fullName;
        user.name = parsed.fullName;
      }
      const incomingPhone =
        parsed.phoneNumber !== undefined ? parsed.phoneNumber : parsed.phone;
      if (incomingPhone !== undefined) {
        user.phoneNumber = incomingPhone || undefined;
      }
      if (parsed.avatarUrl !== undefined) {
        user.avatarUrl = parsed.avatarUrl || undefined;
      }
      if (parsed.preferences) {
        const current = user.toSafeUser().preferences ?? DEFAULT_USER_PREFERENCES;
        user.preferences = {
          theme: parsed.preferences.theme ?? current.theme,
          language: parsed.preferences.language ?? current.language,
          biometricLockEnabled:
            parsed.preferences.biometricLockEnabled ?? current.biometricLockEnabled ?? false,
          notifications: {
            lowStockAlerts:
              parsed.preferences.notifications?.lowStockAlerts ??
              current.notifications.lowStockAlerts,
            orderUpdates:
              parsed.preferences.notifications?.orderUpdates ??
              current.notifications.orderUpdates,
            paymentReminders:
              parsed.preferences.notifications?.paymentReminders ??
              current.notifications.paymentReminders,
            dailySummary:
              parsed.preferences.notifications?.dailySummary ??
              current.notifications.dailySummary,
          },
          invoiceDefaults: {
            defaultTaxRate:
              parsed.preferences.invoiceDefaults?.defaultTaxRate ??
              current.invoiceDefaults.defaultTaxRate,
            paymentTermsDays:
              parsed.preferences.invoiceDefaults?.paymentTermsDays ??
              current.invoiceDefaults.paymentTermsDays,
            invoiceFooterNote:
              parsed.preferences.invoiceDefaults?.invoiceFooterNote ??
              current.invoiceDefaults.invoiceFooterNote,
            showLogoOnInvoice:
              parsed.preferences.invoiceDefaults?.showLogoOnInvoice ??
              current.invoiceDefaults.showLogoOnInvoice,
          },
        };
      }

      await user.save();
      logger.info('User profile updated', { userId: user._id.toString() });

      res.status(200).json({
        success: true,
        data: {
          user: user.toSafeUser(),
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
