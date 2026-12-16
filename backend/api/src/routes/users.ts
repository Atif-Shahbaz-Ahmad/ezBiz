import { Router, type Response } from 'express';
import { z } from 'zod';
import {
  DEFAULT_USER_PREFERENCES,
  type AccountExportData,
  type ApiResponse,
  type AuthUser,
  type ProfileMeResponse,
  type UpdateUserProfileResponse,
  type UploadedImageResponse,
} from '@ezbiz/types';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { BusinessModel } from '../models/Business';
import { ContactModel } from '../models/Contact';
import { OrderModel } from '../models/Order';
import { PaymentModel } from '../models/Payment';
import { ProductModel } from '../models/Product';
import { UserModel } from '../models/User';
import { parseSingleImageUpload, saveUploadedImage } from '../services/uploadService';
import { signAccessToken } from '../utils/jwt';
import { logger } from '../utils/logger';

const router = Router();

const phoneRegex = /^[+\d][\d\s()-]{5,24}$/;

const isValidAvatarUrl = (val: string) =>
  val === '' ||
  /^https?:\/\/.+/i.test(val) ||
  /^\/uploads\/[a-zA-Z0-9._-]+$/.test(val);

const preferencesPatchSchema = z.object({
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
});

const updateUserMeSchema = z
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
      .refine((val) => val === '' || phoneRegex.test(val), 'Please provide a valid phone number')
      .optional(),
    phone: z
      .string()
      .trim()
      .max(25, 'Phone number cannot exceed 25 characters')
      .refine((val) => val === '' || phoneRegex.test(val), 'Please provide a valid phone number')
      .optional(),
    avatarUrl: z
      .string()
      .trim()
      .max(500, 'Avatar URL cannot exceed 500 characters')
      .refine(isValidAvatarUrl, 'Avatar URL must be a valid http(s) or /uploads/ URL')
      .optional(),
    preferences: preferencesPatchSchema.optional(),
  })
  .refine(
    (data) =>
      data.fullName !== undefined ||
      data.phoneNumber !== undefined ||
      data.phone !== undefined ||
      data.avatarUrl !== undefined ||
      data.preferences !== undefined,
    {
      message: 'At least one profile or preference field must be provided.',
    }
  );

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z
    .string()
    .min(8, 'New password must be at least 8 characters')
    .max(128, 'Password cannot exceed 128 characters')
    .regex(/[A-Za-z]/, 'Password must include at least one letter')
    .regex(/\d/, 'Password must include at least one number'),
});

router.get(
  '/me',
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse<ProfileMeResponse>>, next) => {
    try {
      const userId = req.user?.id || req.userId!;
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
      const parsed = updateUserMeSchema.parse(req.body);
      const userId = req.user?.id || req.userId!;

      const user = await UserModel.findById(userId);
      if (!user) {
        throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');
      }

      if (parsed.fullName !== undefined) {
        user.fullName = parsed.fullName;
        user.name = parsed.fullName;
      }

      const incomingPhone = parsed.phoneNumber !== undefined ? parsed.phoneNumber : parsed.phone;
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
              parsed.preferences.notifications?.orderUpdates ?? current.notifications.orderUpdates,
            paymentReminders:
              parsed.preferences.notifications?.paymentReminders ??
              current.notifications.paymentReminders,
            dailySummary:
              parsed.preferences.notifications?.dailySummary ?? current.notifications.dailySummary,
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
      logger.info('User settings updated', { userId: user._id.toString() });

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

router.post(
  '/me/avatar',
  requireAuth,
  parseSingleImageUpload,
  async (
    req: AuthenticatedRequest,
    res: Response<ApiResponse<{ user: AuthUser } & UploadedImageResponse>>,
    next
  ) => {
    try {
      const userId = req.user?.id || req.userId!;
      const user = await UserModel.findById(userId);
      if (!user) {
        throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');
      }

      const saved = await saveUploadedImage(req);
      user.avatarUrl = saved.url;
      await user.save();

      logger.info('User avatar updated', { userId: user._id.toString(), path: saved.path });

      res.status(200).json({
        success: true,
        data: {
          user: user.toSafeUser(),
          url: saved.url,
          path: saved.path,
          mimeType: saved.mimeType,
          size: saved.size,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/me/change-password',
  requireAuth,
  async (
    req: AuthenticatedRequest,
    res: Response<ApiResponse<{ message: string; token: string }>>,
    next
  ) => {
    try {
      const parsed = changePasswordSchema.parse(req.body);
      const userId = req.user?.id || req.userId!;

      const user = await UserModel.findById(userId).select('+passwordHash');
      if (!user) {
        throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');
      }

      if (!user.passwordHash) {
        throw new AppError(
          400,
          'NO_LOCAL_PASSWORD',
          'This account uses Google Sign-In and does not have a local password to change.'
        );
      }

      const valid = await user.comparePassword(parsed.currentPassword);
      if (!valid) {
        throw new AppError(
          401,
          'INVALID_CURRENT_PASSWORD',
          'Current password is incorrect.'
        );
      }

      if (parsed.currentPassword === parsed.newPassword) {
        throw new AppError(
          400,
          'SAME_PASSWORD',
          'New password must be different from your current password.'
        );
      }

      user.passwordHash = parsed.newPassword;
      user.tokenVersion = (user.tokenVersion ?? 0) + 1;
      await user.save();

      const freshToken = signAccessToken({
        sub: user._id.toString(),
        email: user.email,
        tv: user.tokenVersion,
      });

      logger.info('User password changed', { userId: user._id.toString() });

      res.status(200).json({
        success: true,
        data: {
          message: 'Password updated successfully.',
          token: freshToken,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/me/logout-all',
  requireAuth,
  async (
    req: AuthenticatedRequest,
    res: Response<ApiResponse<{ message: string }>>,
    next
  ) => {
    try {
      const userId = req.user?.id || req.userId!;
      const user = await UserModel.findById(userId);
      if (!user) {
        throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');
      }

      user.tokenVersion = (user.tokenVersion ?? 0) + 1;
      await user.save();

      logger.info('User signed out of all devices', { userId: user._id.toString() });

      res.status(200).json({
        success: true,
        data: {
          message: 'All active sessions have been revoked.',
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/me/export',
  requireAuth,
  async (
    req: AuthenticatedRequest,
    res: Response<ApiResponse<AccountExportData>>,
    next
  ) => {
    try {
      const userId = req.user?.id || req.userId!;
      const user = await UserModel.findById(userId);
      if (!user) {
        throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');
      }

      const business =
        (user.activeBusinessId
          ? await BusinessModel.findOne({ _id: user.activeBusinessId, ownerId: user._id })
          : null) || (await BusinessModel.findOne({ ownerId: user._id }));

      const [products, contacts, orders, payments] = business
        ? await Promise.all([
            ProductModel.find({ businessId: business._id, ownerId: user._id }).sort({
              createdAt: -1,
            }),
            ContactModel.find({ businessId: business._id, ownerId: user._id }).sort({
              createdAt: -1,
            }),
            OrderModel.find({ businessId: business._id, ownerId: user._id }).sort({
              createdAt: -1,
            }),
            PaymentModel.find({ businessId: business._id, ownerId: user._id }).sort({
              paidAt: -1,
            }),
          ])
        : [[], [], [], []];

      res.status(200).json({
        success: true,
        data: {
          exportedAt: new Date().toISOString(),
          user: user.toSafeUser(),
          business: business ? business.toSafeBusiness() : null,
          summary: {
            productsCount: products.length,
            contactsCount: contacts.length,
            ordersCount: orders.length,
            paymentsCount: payments.length,
          },
          products: products.map((p) => p.toSafeProduct()),
          contacts: contacts.map((c) => c.toSafeContact()),
          orders: orders.map((o) => o.toSafeOrder()),
          payments: payments.map((p) => p.toSafePayment()),
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
