import { Router, type Response } from 'express';
import {
  roundMoney,
  type ApiResponse,
  type DashboardPeriod,
  type DashboardSummaryResponse,
  type TopSellingItem,
} from '@ezbiz/types';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth';
import { ContactModel } from '../models/Contact';
import { OrderModel } from '../models/Order';
import { PaymentModel } from '../models/Payment';
import { ProductModel } from '../models/Product';
import { resolveActiveBusinessId } from '../utils/businessScope';

const router = Router();

function parsePeriod(raw: unknown): DashboardPeriod {
  if (raw === 'today' || raw === '7d' || raw === '30d' || raw === 'all') {
    return raw;
  }
  return '30d';
}

function getPeriodStartDate(period: DashboardPeriod): Date | null {
  const now = new Date();
  if (period === 'today') {
    return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  }
  if (period === '7d') {
    return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  }
  if (period === '30d') {
    return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  }
  return null;
}

router.get(
  '/',
  requireAuth,
  async (
    req: AuthenticatedRequest,
    res: Response<ApiResponse<DashboardSummaryResponse>>,
    next
  ) => {
    try {
      const userId = req.user?.id || req.userId!;
      const businessId = await resolveActiveBusinessId(userId);
      const period = parsePeriod(req.query.period);
      const startDate = getPeriodStartDate(period);

      const orderPeriodFilter: Record<string, unknown> = {
        businessId,
        ownerId: userId,
      };
      if (startDate) {
        orderPeriodFilter.createdAt = { $gte: startDate };
      }

      const paymentPeriodFilter: Record<string, unknown> = {
        businessId,
        ownerId: userId,
      };
      if (startDate) {
        paymentPeriodFilter.paidAt = { $gte: startDate };
      }

      const [
        periodOrders,
        allActiveReceivables,
        periodPayments,
        products,
        totalContactsCount,
        recentOrders,
        recentPayments,
      ] = await Promise.all([
        OrderModel.find(orderPeriodFilter),
        OrderModel.find({
          businessId,
          ownerId: userId,
          status: { $ne: 'cancelled' },
          balanceDue: { $gt: 0 },
        }).select('balanceDue'),
        PaymentModel.find(paymentPeriodFilter),
        ProductModel.find({ businessId, ownerId: userId, isActive: true }).sort({
          stockQuantity: 1,
        }),
        ContactModel.countDocuments({ businessId, ownerId: userId, isArchived: false }),
        OrderModel.find({ businessId, ownerId: userId }).sort({ createdAt: -1 }).limit(5),
        PaymentModel.find({ businessId, ownerId: userId }).sort({ paidAt: -1 }).limit(5),
      ]);

      // Exclude payments attached to cancelled orders from collectedPayments KPI
      const cancelledOrderIds = new Set(
        (
          await OrderModel.find({
            businessId,
            ownerId: userId,
            status: 'cancelled',
          }).select('_id')
        ).map((o) => o._id.toString())
      );

      let totalRevenue = 0;
      let completedOrdersCount = 0;
      let pendingOrdersCount = 0;
      let cancelledOrdersCount = 0;

      const itemAgg = new Map<string, TopSellingItem>();

      for (const order of periodOrders) {
        if (order.status === 'completed') {
          completedOrdersCount += 1;
          totalRevenue += order.totalAmount;

          for (const item of order.items) {
            const key = item.productId.toString();
            const existing = itemAgg.get(key);
            if (existing) {
              existing.quantitySold = roundMoney(existing.quantitySold + item.quantity);
              existing.revenue = roundMoney(existing.revenue + item.lineTotal);
            } else {
              itemAgg.set(key, {
                productId: key,
                productName: item.productName,
                unit: item.unit || 'pcs',
                quantitySold: roundMoney(item.quantity),
                revenue: roundMoney(item.lineTotal),
              });
            }
          }
        } else if (order.status === 'pending') {
          pendingOrdersCount += 1;
        } else if (order.status === 'cancelled') {
          cancelledOrdersCount += 1;
        }
      }

      const collectedPayments = roundMoney(
        periodPayments
          .filter((p) => !cancelledOrderIds.has(p.orderId.toString()))
          .reduce((sum, p) => sum + p.amount, 0)
      );

      const pendingReceivables = roundMoney(
        allActiveReceivables.reduce((sum, o) => sum + o.balanceDue, 0)
      );

      const safeProducts = products.map((p) => p.toSafeProduct());
      const lowStockItems = safeProducts.filter(
        (p) => p.trackStock && p.stockQuantity <= p.reorderLevel
      );
      const outOfStockCount = safeProducts.filter(
        (p) => p.trackStock && p.stockQuantity === 0
      ).length;

      const topItems = Array.from(itemAgg.values())
        .sort((a, b) => b.revenue - a.revenue || b.quantitySold - a.quantitySold)
        .slice(0, 5);

      res.status(200).json({
        success: true,
        data: {
          period,
          kpis: {
            totalRevenue: roundMoney(totalRevenue),
            collectedPayments,
            pendingReceivables,
            completedOrdersCount,
            pendingOrdersCount,
            cancelledOrdersCount,
            totalOrdersCount: periodOrders.length,
            totalProductsCount: safeProducts.length,
            lowStockCount: lowStockItems.length,
            outOfStockCount,
            totalContactsCount,
          },
          topItems,
          recentOrders: recentOrders.map((o) => o.toSafeOrder()),
          recentPayments: recentPayments.map((p) => p.toSafePayment()),
          lowStockItems: lowStockItems.slice(0, 5),
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
