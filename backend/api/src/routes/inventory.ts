import { Router, type Response } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import type {
  ApiResponse,
  InventoryOverviewResponse,
  Product,
  StockMovement,
} from '@ezbiz/types';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth';
import { ProductModel } from '../models/Product';
import { StockMovementModel } from '../models/StockMovement';
import { adjustProductStock, restockProduct } from '../services/stockService';
import { escapeRegex, resolveActiveBusinessId } from '../utils/businessScope';

const router = Router();

const restockSchema = z.object({
  quantity: z
    .number({ invalid_type_error: 'Restock quantity must be a number' })
    .positive('Restock quantity must be greater than 0'),
  reason: z.string().trim().max(300, 'Reason cannot exceed 300 characters').optional(),
  costPrice: z
    .number({ invalid_type_error: 'Cost price must be a number' })
    .min(0, 'Cost price cannot be negative')
    .optional(),
});

const adjustSchema = z.object({
  delta: z
    .number({ invalid_type_error: 'Adjustment delta must be a number' })
    .refine((v) => v !== 0, 'Adjustment delta cannot be 0'),
  reason: z.string().trim().max(300, 'Reason cannot exceed 300 characters').optional(),
});

router.get(
  '/',
  requireAuth,
  async (
    req: AuthenticatedRequest,
    res: Response<ApiResponse<InventoryOverviewResponse>>,
    next
  ) => {
    try {
      const userId = req.user?.id || req.userId!;
      const businessId = await resolveActiveBusinessId(userId);

      const queryFilter: Record<string, unknown> = {
        businessId,
        ownerId: userId,
        isActive: true,
      };

      const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
      if (search) {
        const regex = new RegExp(escapeRegex(search), 'i');
        queryFilter.$or = [{ name: regex }, { sku: regex }, { category: regex }];
      }

      const [allActiveProducts, recentMovements] = await Promise.all([
        ProductModel.find(queryFilter).sort({ stockQuantity: 1, name: 1 }),
        StockMovementModel.find({ businessId, ownerId: userId })
          .sort({ createdAt: -1 })
          .limit(30),
      ]);

      const safeAll = allActiveProducts.map((p) => p.toSafeProduct());
      const tracked = safeAll.filter((p) => p.trackStock);
      const lowStockProducts = tracked.filter((p) => p.stockQuantity <= p.reorderLevel);
      const outOfStockCount = tracked.filter((p) => p.stockQuantity === 0).length;
      const totalUnits = tracked.reduce((sum, p) => sum + p.stockQuantity, 0);

      const filterMode =
        typeof req.query.filter === 'string' ? req.query.filter.toLowerCase() : 'all';
      let products = safeAll;
      if (filterMode === 'low_stock') {
        products = lowStockProducts;
      } else if (filterMode === 'out_of_stock') {
        products = tracked.filter((p) => p.stockQuantity === 0);
      } else if (filterMode === 'tracked') {
        products = tracked;
      }

      res.status(200).json({
        success: true,
        data: {
          products,
          lowStockProducts,
          outOfStockCount,
          lowStockCount: lowStockProducts.length,
          trackedCount: tracked.length,
          totalUnits,
          recentMovements: recentMovements.map((m) => m.toSafeMovement()),
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/movements',
  requireAuth,
  async (
    req: AuthenticatedRequest,
    res: Response<ApiResponse<{ movements: StockMovement[] }>>,
    next
  ) => {
    try {
      const userId = req.user?.id || req.userId!;
      const businessId = await resolveActiveBusinessId(userId);

      const filter: Record<string, unknown> = {
        businessId,
        ownerId: userId,
      };

      const productId = typeof req.query.productId === 'string' ? req.query.productId.trim() : '';
      if (productId && mongoose.Types.ObjectId.isValid(productId)) {
        filter.productId = productId;
      }

      const rawLimit = Number(req.query.limit || 50);
      const limit = Number.isFinite(rawLimit) ? Math.min(200, Math.max(1, rawLimit)) : 50;

      const movements = await StockMovementModel.find(filter)
        .sort({ createdAt: -1 })
        .limit(limit);

      res.status(200).json({
        success: true,
        data: {
          movements: movements.map((m) => m.toSafeMovement()),
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:productId/restock',
  requireAuth,
  async (
    req: AuthenticatedRequest,
    res: Response<ApiResponse<{ product: Product; movement: StockMovement }>>,
    next
  ) => {
    try {
      const userId = req.user?.id || req.userId!;
      const businessId = await resolveActiveBusinessId(userId);
      const parsed = restockSchema.parse(req.body);

      const result = await restockProduct({
        businessId,
        ownerId: userId,
        productId: String(req.params.productId),
        quantity: parsed.quantity,
        reason: parsed.reason,
        costPrice: parsed.costPrice,
      });

      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:productId/adjust',
  requireAuth,
  async (
    req: AuthenticatedRequest,
    res: Response<ApiResponse<{ product: Product; movement: StockMovement }>>,
    next
  ) => {
    try {
      const userId = req.user?.id || req.userId!;
      const businessId = await resolveActiveBusinessId(userId);
      const parsed = adjustSchema.parse(req.body);

      const result = await adjustProductStock({
        businessId,
        ownerId: userId,
        productId: String(req.params.productId),
        delta: parsed.delta,
        reason: parsed.reason,
      });

      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
