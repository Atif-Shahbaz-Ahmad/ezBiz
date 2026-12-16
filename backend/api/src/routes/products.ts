import { Router, type Response } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import type { ApiResponse, Product } from '@ezbiz/types';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { BusinessModel } from '../models/Business';
import { OrderModel } from '../models/Order';
import { ProductModel } from '../models/Product';
import { UserModel } from '../models/User';
import { logger } from '../utils/logger';

const router = Router();

const createProductSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Product name is required')
    .max(120, 'Product name cannot exceed 120 characters'),
  sku: z
    .string()
    .trim()
    .toUpperCase()
    .max(60, 'SKU cannot exceed 60 characters')
    .optional(),
  category: z
    .string()
    .trim()
    .max(60, 'Category cannot exceed 60 characters')
    .optional(),
  description: z
    .string()
    .trim()
    .max(500, 'Description cannot exceed 500 characters')
    .optional(),
  sellingPrice: z
    .number({ invalid_type_error: 'Selling price must be a number' })
    .min(0, 'Selling price cannot be negative'),
  costPrice: z
    .number({ invalid_type_error: 'Cost price must be a number' })
    .min(0, 'Cost price cannot be negative')
    .optional(),
  unit: z
    .string()
    .trim()
    .max(20, 'Unit cannot exceed 20 characters')
    .optional(),
  stockQuantity: z
    .number({ invalid_type_error: 'Stock quantity must be a number' })
    .min(0, 'Stock quantity cannot be negative')
    .optional(),
  reorderLevel: z
    .number({ invalid_type_error: 'Reorder level must be a number' })
    .min(0, 'Reorder level cannot be negative')
    .optional(),
  trackStock: z.boolean().optional(),
  isActive: z.boolean().optional(),
  imageUrl: z
    .string()
    .trim()
    .max(500, 'Image URL cannot exceed 500 characters')
    .refine(
      (val) => val === '' || /^https?:\/\/.+/i.test(val),
      'Image URL must be a valid http(s) URL'
    )
    .optional(),
});

const updateProductSchema = createProductSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one product field must be provided for update.',
  });

function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isDuplicateKeyError(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: number }).code === 11000
  );
}

async function resolveActiveBusinessId(userId: string): Promise<mongoose.Types.ObjectId> {
  const user = await UserModel.findById(userId).select('activeBusinessId');
  if (!user) {
    throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');
  }

  let business = null;
  if (user.activeBusinessId) {
    business = await BusinessModel.findOne({
      _id: user.activeBusinessId,
      ownerId: user._id,
    }).select('_id');
  }
  if (!business) {
    business = await BusinessModel.findOne({ ownerId: user._id }).select('_id');
  }

  if (!business) {
    throw new AppError(
      404,
      'BUSINESS_NOT_FOUND',
      'No active business profile found. Complete business onboarding first.'
    );
  }

  return business._id as mongoose.Types.ObjectId;
}

router.get(
  '/',
  requireAuth,
  async (
    req: AuthenticatedRequest,
    res: Response<ApiResponse<{ products: Product[] }>>,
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
      if (status === 'active') {
        filter.isActive = true;
      } else if (status === 'inactive') {
        filter.isActive = false;
      }

      const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
      if (category) {
        filter.category = category;
      }

      const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
      if (search) {
        const regex = new RegExp(escapeRegex(search), 'i');
        filter.$or = [{ name: regex }, { sku: regex }];
      }

      const products = await ProductModel.find(filter).sort({ createdAt: -1 });

      res.status(200).json({
        success: true,
        data: {
          products: products.map((p) => p.toSafeProduct()),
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
    res: Response<ApiResponse<{ product: Product }>>,
    next
  ) => {
    try {
      const userId = req.user?.id || req.userId!;
      const productId = String(req.params.id);
      if (!mongoose.Types.ObjectId.isValid(productId)) {
        throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Product not found.');
      }

      const businessId = await resolveActiveBusinessId(userId);
      const product = await ProductModel.findOne({
        _id: productId,
        businessId,
        ownerId: userId,
      });

      if (!product) {
        throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Product not found.');
      }

      res.status(200).json({
        success: true,
        data: {
          product: product.toSafeProduct(),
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
    res: Response<ApiResponse<{ product: Product }>>,
    next
  ) => {
    try {
      const parsed = createProductSchema.parse(req.body);
      const userId = req.user?.id || req.userId!;
      const businessId = await resolveActiveBusinessId(userId);

      const product = await ProductModel.create({
        businessId,
        ownerId: userId,
        name: parsed.name,
        sku: parsed.sku || undefined,
        category: parsed.category || 'General',
        description: parsed.description || undefined,
        sellingPrice: parsed.sellingPrice,
        costPrice: parsed.costPrice,
        unit: parsed.unit || 'pcs',
        stockQuantity: parsed.stockQuantity ?? 0,
        reorderLevel: parsed.reorderLevel ?? 5,
        trackStock: parsed.trackStock ?? false,
        isActive: parsed.isActive ?? true,
        imageUrl: parsed.imageUrl || undefined,
      });

      logger.info('Product created', {
        userId,
        businessId: businessId.toString(),
        productId: product._id.toString(),
      });

      res.status(201).json({
        success: true,
        data: {
          product: product.toSafeProduct(),
        },
      });
    } catch (err) {
      if (isDuplicateKeyError(err)) {
        next(
          new AppError(
            409,
            'DUPLICATE_SKU',
            'A product with this SKU already exists in your store.'
          )
        );
        return;
      }
      next(err);
    }
  }
);

router.patch(
  '/:id',
  requireAuth,
  async (
    req: AuthenticatedRequest,
    res: Response<ApiResponse<{ product: Product }>>,
    next
  ) => {
    try {
      const userId = req.user?.id || req.userId!;
      const productId = String(req.params.id);
      if (!mongoose.Types.ObjectId.isValid(productId)) {
        throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Product not found.');
      }

      const parsed = updateProductSchema.parse(req.body);
      const businessId = await resolveActiveBusinessId(userId);

      const product = await ProductModel.findOne({
        _id: productId,
        businessId,
        ownerId: userId,
      });

      if (!product) {
        throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Product not found.');
      }

      if (parsed.name !== undefined) product.name = parsed.name;
      if (parsed.sku !== undefined) product.sku = parsed.sku || undefined;
      if (parsed.category !== undefined) product.category = parsed.category || 'General';
      if (parsed.description !== undefined) product.description = parsed.description || undefined;
      if (parsed.sellingPrice !== undefined) product.sellingPrice = parsed.sellingPrice;
      if (parsed.costPrice !== undefined) product.costPrice = parsed.costPrice;
      if (parsed.unit !== undefined) product.unit = parsed.unit || 'pcs';
      if (parsed.stockQuantity !== undefined) product.stockQuantity = parsed.stockQuantity;
      if (parsed.reorderLevel !== undefined) product.reorderLevel = parsed.reorderLevel;
      if (parsed.trackStock !== undefined) product.trackStock = parsed.trackStock;
      if (parsed.isActive !== undefined) product.isActive = parsed.isActive;
      if (parsed.imageUrl !== undefined) product.imageUrl = parsed.imageUrl || undefined;

      await product.save();

      logger.info('Product updated', {
        userId,
        businessId: businessId.toString(),
        productId: product._id.toString(),
      });

      res.status(200).json({
        success: true,
        data: {
          product: product.toSafeProduct(),
        },
      });
    } catch (err) {
      if (isDuplicateKeyError(err)) {
        next(
          new AppError(
            409,
            'DUPLICATE_SKU',
            'A product with this SKU already exists in your store.'
          )
        );
        return;
      }
      next(err);
    }
  }
);

router.delete(
  '/:id',
  requireAuth,
  async (
    req: AuthenticatedRequest,
    res: Response<ApiResponse<{ deleted: boolean; id: string }>>,
    next
  ) => {
    try {
      const userId = req.user?.id || req.userId!;
      const productId = String(req.params.id);
      if (!mongoose.Types.ObjectId.isValid(productId)) {
        throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Product not found.');
      }

      const businessId = await resolveActiveBusinessId(userId);

      const usedInOrder = await OrderModel.exists({
        businessId,
        ownerId: userId,
        'items.productId': new mongoose.Types.ObjectId(productId),
      });

      if (usedInOrder) {
        throw new AppError(
          409,
          'PRODUCT_IN_USE',
          'This product is referenced in existing orders. Mark it inactive instead of deleting it.'
        );
      }

      const deleted = await ProductModel.findOneAndDelete({
        _id: productId,
        businessId,
        ownerId: userId,
      });

      if (!deleted) {
        throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Product not found.');
      }

      logger.info('Product deleted', {
        userId,
        businessId: businessId.toString(),
        productId,
      });

      res.status(200).json({
        success: true,
        data: {
          deleted: true,
          id: productId,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
