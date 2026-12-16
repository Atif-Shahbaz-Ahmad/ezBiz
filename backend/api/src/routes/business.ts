import { Router, type Response } from 'express';
import { z } from 'zod';
import type {
  ApiResponse,
  BusinessMeResponse,
  BusinessOnboardingResponse,
  BusinessProfile,
  UploadedImageResponse,
} from '@ezbiz/types';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { BusinessModel } from '../models/Business';
import { UserModel } from '../models/User';
import { parseSingleImageUpload, saveUploadedImage } from '../services/uploadService';
import { logger } from '../utils/logger';

const router = Router();

const phoneRegex = /^[+\d][\d\s()-]{5,24}$/;

const emailSchema = z
  .string()
  .trim()
  .email('Please provide a valid contact email address')
  .toLowerCase();

const isValidMediaUrl = (val: string) =>
  val === '' || /^https?:\/\/.+/i.test(val) || /^\/uploads\/[a-zA-Z0-9._-]+$/.test(val);

const onboardingSchema = z.object({
  businessName: z
    .string()
    .trim()
    .min(2, 'Business name must be at least 2 characters')
    .max(120, 'Business name cannot exceed 120 characters'),
  businessCategory: z
    .string()
    .trim()
    .min(2, 'Business category is required')
    .max(60, 'Business category cannot exceed 60 characters'),
  description: z
    .string()
    .trim()
    .max(500, 'Description cannot exceed 500 characters')
    .optional(),
  contactEmail: emailSchema,
  contactPhone: z
    .string()
    .trim()
    .min(7, 'Contact phone must be at least 7 characters')
    .max(25, 'Contact phone cannot exceed 25 characters')
    .regex(phoneRegex, 'Please provide a valid contact phone number'),
  address: z.object({
    street: z.string().trim().max(160, 'Street address cannot exceed 160 characters').optional(),
    city: z
      .string()
      .trim()
      .min(2, 'City is required and must be at least 2 characters')
      .max(80, 'City cannot exceed 80 characters'),
    state: z.string().trim().max(80, 'State cannot exceed 80 characters').optional(),
    country: z.string().trim().max(80, 'Country cannot exceed 80 characters').optional(),
  }),
  currency: z
    .string()
    .trim()
    .toUpperCase()
    .min(3, 'Currency code must be at least 3 characters')
    .max(10, 'Currency code cannot exceed 10 characters')
    .default('PKR'),
  logoUrl: z
    .string()
    .trim()
    .max(500, 'Logo URL cannot exceed 500 characters')
    .refine(
      (val) => val === '' || /^https?:\/\/.+/i.test(val),
      'Logo URL must be a valid http(s) URL'
    )
    .optional(),
});

const updateBusinessSchema = z
  .object({
    businessName: z
      .string()
      .trim()
      .min(2, 'Business name must be at least 2 characters')
      .max(120, 'Business name cannot exceed 120 characters')
      .optional(),
    businessCategory: z
      .string()
      .trim()
      .min(2, 'Business category must be at least 2 characters')
      .max(60, 'Business category cannot exceed 60 characters')
      .optional(),
    description: z
      .string()
      .trim()
      .max(500, 'Description cannot exceed 500 characters')
      .optional(),
    contactEmail: emailSchema.optional(),
    contactPhone: z
      .string()
      .trim()
      .min(7, 'Contact phone must be at least 7 characters')
      .max(25, 'Contact phone cannot exceed 25 characters')
      .regex(phoneRegex, 'Please provide a valid contact phone number')
      .optional(),
    address: z
      .object({
        street: z
          .string()
          .trim()
          .max(160, 'Street address cannot exceed 160 characters')
          .optional(),
        city: z
          .string()
          .trim()
          .min(2, 'City must be at least 2 characters')
          .max(80, 'City cannot exceed 80 characters')
          .optional(),
        state: z.string().trim().max(80, 'State cannot exceed 80 characters').optional(),
        country: z.string().trim().max(80, 'Country cannot exceed 80 characters').optional(),
      })
      .optional(),
    currency: z
      .string()
      .trim()
      .toUpperCase()
      .min(3, 'Currency code must be at least 3 characters')
      .max(10, 'Currency code cannot exceed 10 characters')
      .optional(),
    logoUrl: z
      .string()
      .trim()
      .max(500, 'Logo URL cannot exceed 500 characters')
      .refine(isValidMediaUrl, 'Logo URL must be a valid http(s) or /uploads/ URL')
      .optional(),
    taxId: z
      .string()
      .trim()
      .max(60, 'Tax / NTN ID cannot exceed 60 characters')
      .optional(),
    defaultTaxRate: z
      .number({ invalid_type_error: 'Default tax rate must be a number' })
      .min(0, 'Default tax rate cannot be negative')
      .max(100, 'Default tax rate cannot exceed 100%')
      .optional(),
    defaultLowStockThreshold: z
      .number({ invalid_type_error: 'Default low-stock threshold must be a number' })
      .min(0, 'Default low-stock threshold cannot be negative')
      .optional(),
    paymentTermsDays: z
      .number({ invalid_type_error: 'Payment terms must be a number' })
      .min(0, 'Payment terms cannot be negative')
      .max(365, 'Payment terms cannot exceed 365 days')
      .optional(),
    invoiceFooterNote: z
      .string()
      .trim()
      .max(300, 'Invoice footer note cannot exceed 300 characters')
      .optional(),
    showLogoOnInvoice: z.boolean().optional(),
  })
  .refine(
    (data) =>
      data.businessName !== undefined ||
      data.businessCategory !== undefined ||
      data.description !== undefined ||
      data.contactEmail !== undefined ||
      data.contactPhone !== undefined ||
      data.address !== undefined ||
      data.currency !== undefined ||
      data.logoUrl !== undefined ||
      data.taxId !== undefined ||
      data.defaultTaxRate !== undefined ||
      data.defaultLowStockThreshold !== undefined ||
      data.paymentTermsDays !== undefined ||
      data.invoiceFooterNote !== undefined ||
      data.showLogoOnInvoice !== undefined,
    {
      message: 'At least one business field must be provided for update.',
    }
  );

router.post(
  '/onboarding',
  requireAuth,
  async (
    req: AuthenticatedRequest,
    res: Response<ApiResponse<BusinessOnboardingResponse>>,
    next
  ) => {
    try {
      const parsed = onboardingSchema.parse(req.body);
      const userId = req.user?.id || req.userId;

      const user = await UserModel.findById(userId);
      if (!user) {
        throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');
      }

      const existingBusiness = await BusinessModel.exists({ ownerId: user._id });

      const business = await BusinessModel.findOneAndUpdate(
        { ownerId: user._id },
        {
          $set: {
            ownerId: user._id,
            businessName: parsed.businessName,
            businessCategory: parsed.businessCategory,
            description: parsed.description || undefined,
            contactEmail: parsed.contactEmail,
            contactPhone: parsed.contactPhone,
            address: {
              street: parsed.address.street || undefined,
              city: parsed.address.city,
              state: parsed.address.state || undefined,
              country: parsed.address.country || undefined,
            },
            currency: parsed.currency || 'PKR',
            logoUrl: parsed.logoUrl || undefined,
            isActive: true,
          },
        },
        {
          new: true,
          upsert: true,
          runValidators: true,
          setDefaultsOnInsert: true,
        }
      );

      user.onboardingCompleted = true;
      user.activeBusinessId = business._id;
      await user.save();

      logger.info('Business onboarding completed', {
        userId: user._id.toString(),
        businessId: business._id.toString(),
        updatedExisting: Boolean(existingBusiness),
      });

      res.status(existingBusiness ? 200 : 201).json({
        success: true,
        data: {
          user: user.toSafeUser(),
          business: business.toSafeBusiness(),
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/me',
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse<BusinessMeResponse>>, next) => {
    try {
      const userId = req.user?.id || req.userId;
      const business = await BusinessModel.findOne({ ownerId: userId });

      if (!business) {
        throw new AppError(
          404,
          'BUSINESS_NOT_FOUND',
          'No business profile found for this account.'
        );
      }

      res.status(200).json({
        success: true,
        data: {
          business: business.toSafeBusiness(),
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

async function handleBusinessUpdate(
  req: AuthenticatedRequest,
  res: Response<ApiResponse<BusinessMeResponse>>,
  next: (err?: unknown) => void
) {
  try {
    const parsed = updateBusinessSchema.parse(req.body);
    const userId = req.user?.id || req.userId;

    const business = await BusinessModel.findOne({ ownerId: userId });
    if (!business) {
      throw new AppError(
        404,
        'BUSINESS_NOT_FOUND',
        'No business profile found for this account.'
      );
    }

    if (parsed.businessName !== undefined) {
      business.businessName = parsed.businessName;
    }
    if (parsed.businessCategory !== undefined) {
      business.businessCategory = parsed.businessCategory;
    }
    if (parsed.description !== undefined) {
      business.description = parsed.description || undefined;
    }
    if (parsed.contactEmail !== undefined) {
      business.contactEmail = parsed.contactEmail;
    }
    if (parsed.contactPhone !== undefined) {
      business.contactPhone = parsed.contactPhone;
    }
    if (parsed.currency !== undefined) {
      business.currency = parsed.currency;
    }
    if (parsed.logoUrl !== undefined) {
      business.logoUrl = parsed.logoUrl || undefined;
    }
    if (parsed.taxId !== undefined) {
      business.taxId = parsed.taxId || undefined;
    }
    if (parsed.defaultTaxRate !== undefined) {
      business.defaultTaxRate = parsed.defaultTaxRate;
    }
    if (parsed.defaultLowStockThreshold !== undefined) {
      business.defaultLowStockThreshold = parsed.defaultLowStockThreshold;
    }
    if (parsed.paymentTermsDays !== undefined) {
      business.paymentTermsDays = parsed.paymentTermsDays;
    }
    if (parsed.invoiceFooterNote !== undefined) {
      business.invoiceFooterNote =
        parsed.invoiceFooterNote || 'Thank you for your business!';
    }
    if (parsed.showLogoOnInvoice !== undefined) {
      business.showLogoOnInvoice = parsed.showLogoOnInvoice;
    }
    if (parsed.address !== undefined) {
      business.address = {
        street:
          parsed.address.street !== undefined
            ? parsed.address.street || undefined
            : business.address.street,
        city: parsed.address.city !== undefined ? parsed.address.city : business.address.city,
        state:
          parsed.address.state !== undefined
            ? parsed.address.state || undefined
            : business.address.state,
        country:
          parsed.address.country !== undefined
            ? parsed.address.country || undefined
            : business.address.country,
      };
    }

    await business.save();
    logger.info('Business profile updated', {
      userId,
      businessId: business._id.toString(),
    });

    res.status(200).json({
      success: true,
      data: {
        business: business.toSafeBusiness(),
      },
    });
  } catch (err) {
    next(err);
  }
}

router.patch('/me', requireAuth, handleBusinessUpdate);
router.patch('/settings', requireAuth, handleBusinessUpdate);

router.post(
  '/logo',
  requireAuth,
  parseSingleImageUpload,
  async (
    req: AuthenticatedRequest,
    res: Response<ApiResponse<{ business: BusinessProfile } & UploadedImageResponse>>,
    next
  ) => {
    try {
      const userId = req.user?.id || req.userId;
      const business = await BusinessModel.findOne({ ownerId: userId });
      if (!business) {
        throw new AppError(
          404,
          'BUSINESS_NOT_FOUND',
          'No business profile found for this account.'
        );
      }

      const saved = await saveUploadedImage(req);
      business.logoUrl = saved.url;
      await business.save();

      logger.info('Business logo updated', {
        userId,
        businessId: business._id.toString(),
        path: saved.path,
      });

      res.status(200).json({
        success: true,
        data: {
          business: business.toSafeBusiness(),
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

export default router;
