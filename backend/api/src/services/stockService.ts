import mongoose from 'mongoose';
import { AppError } from '../middleware/errorHandler';
import type { IOrderItemSubdoc } from '../models/Order';
import { ProductModel } from '../models/Product';
import { StockMovementModel } from '../models/StockMovement';

interface DeductionRecord {
  productId: mongoose.Types.ObjectId;
  productName: string;
  productSku?: string;
  quantity: number;
  previousStock: number;
  newStock: number;
}

function aggregateQuantitiesByProduct(items: IOrderItemSubdoc[]): Map<string, number> {
  const totals = new Map<string, number>();
  for (const item of items) {
    const key = item.productId.toString();
    totals.set(key, (totals.get(key) ?? 0) + item.quantity);
  }
  return totals;
}

export async function deductStockForOrder(params: {
  businessId: mongoose.Types.ObjectId;
  ownerId: string;
  orderId: mongoose.Types.ObjectId;
  orderNumber: string;
  items: IOrderItemSubdoc[];
}): Promise<void> {
  const { businessId, ownerId, orderId, orderNumber, items } = params;
  const qtyByProduct = aggregateQuantitiesByProduct(items);
  const applied: DeductionRecord[] = [];

  try {
    for (const [productIdStr, qty] of qtyByProduct.entries()) {
      const product = await ProductModel.findOne({
        _id: productIdStr,
        businessId,
        ownerId,
      });

      if (!product) {
        throw new AppError(
          404,
          'PRODUCT_NOT_FOUND',
          'One or more products in this order no longer exist.'
        );
      }

      if (!product.trackStock) {
        continue;
      }

      const updated = await ProductModel.findOneAndUpdate(
        {
          _id: product._id,
          businessId,
          ownerId,
          trackStock: true,
          stockQuantity: { $gte: qty },
        },
        {
          $inc: { stockQuantity: -qty },
        },
        { new: true }
      );

      if (!updated) {
        const latest = await ProductModel.findById(product._id).select('stockQuantity name unit');
        const available = latest?.stockQuantity ?? product.stockQuantity;
        throw new AppError(
          409,
          'INSUFFICIENT_STOCK',
          `Insufficient stock for "${product.name}". Available: ${available} ${product.unit || 'pcs'}, requested: ${qty}.`
        );
      }

      applied.push({
        productId: product._id as mongoose.Types.ObjectId,
        productName: updated.name,
        productSku: updated.sku,
        quantity: qty,
        previousStock: updated.stockQuantity + qty,
        newStock: updated.stockQuantity,
      });
    }

    if (applied.length > 0) {
      await StockMovementModel.insertMany(
        applied.map((entry) => ({
          businessId,
          ownerId,
          productId: entry.productId,
          productName: entry.productName,
          productSku: entry.productSku,
          type: 'order_deduction',
          quantityDelta: -entry.quantity,
          previousStock: entry.previousStock,
          newStock: entry.newStock,
          reason: `Order ${orderNumber} completed`,
          orderId,
          orderNumber,
        }))
      );
    }
  } catch (err) {
    // Compensating rollback for any stock decrements already applied
    for (const entry of applied) {
      await ProductModel.findOneAndUpdate(
        { _id: entry.productId, businessId, ownerId },
        { $inc: { stockQuantity: entry.quantity } }
      );
    }
    throw err;
  }
}

export async function restoreStockForOrder(params: {
  businessId: mongoose.Types.ObjectId;
  ownerId: string;
  orderId: mongoose.Types.ObjectId;
  orderNumber: string;
  items: IOrderItemSubdoc[];
  reason?: string;
}): Promise<void> {
  const { businessId, ownerId, orderId, orderNumber, items, reason } = params;
  const qtyByProduct = aggregateQuantitiesByProduct(items);
  const movementDocs: Record<string, unknown>[] = [];

  for (const [productIdStr, qty] of qtyByProduct.entries()) {
    const updated = await ProductModel.findOneAndUpdate(
      {
        _id: productIdStr,
        businessId,
        ownerId,
        trackStock: true,
      },
      {
        $inc: { stockQuantity: qty },
      },
      { new: true }
    );

    if (updated) {
      movementDocs.push({
        businessId,
        ownerId,
        productId: updated._id,
        productName: updated.name,
        productSku: updated.sku,
        type: 'order_restore',
        quantityDelta: qty,
        previousStock: Math.max(0, updated.stockQuantity - qty),
        newStock: updated.stockQuantity,
        reason: reason || `Order ${orderNumber} cancelled`,
        orderId,
        orderNumber,
      });
    }
  }

  if (movementDocs.length > 0) {
    await StockMovementModel.insertMany(movementDocs);
  }
}

export async function restockProduct(params: {
  businessId: mongoose.Types.ObjectId;
  ownerId: string;
  productId: string;
  quantity: number;
  reason?: string;
  costPrice?: number;
}) {
  const { businessId, ownerId, productId, quantity, reason, costPrice } = params;

  if (!mongoose.Types.ObjectId.isValid(productId)) {
    throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Product not found.');
  }

  const updateFields: Record<string, unknown> = {
    $inc: { stockQuantity: quantity },
    $set: {
      trackStock: true,
      ...(costPrice !== undefined ? { costPrice } : {}),
    },
  };

  const updated = await ProductModel.findOneAndUpdate(
    { _id: productId, businessId, ownerId },
    updateFields,
    { new: true }
  );

  if (!updated) {
    throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Product not found.');
  }

  const previousStock = Math.max(0, updated.stockQuantity - quantity);
  const movement = await StockMovementModel.create({
    businessId,
    ownerId,
    productId: updated._id,
    productName: updated.name,
    productSku: updated.sku,
    type: 'restock',
    quantityDelta: quantity,
    previousStock,
    newStock: updated.stockQuantity,
    reason: reason || 'Manual restock',
  });

  return {
    product: updated.toSafeProduct(),
    movement: movement.toSafeMovement(),
  };
}

export async function adjustProductStock(params: {
  businessId: mongoose.Types.ObjectId;
  ownerId: string;
  productId: string;
  delta: number;
  reason?: string;
}) {
  const { businessId, ownerId, productId, delta, reason } = params;

  if (!mongoose.Types.ObjectId.isValid(productId)) {
    throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Product not found.');
  }

  const existing = await ProductModel.findOne({ _id: productId, businessId, ownerId });
  if (!existing) {
    throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Product not found.');
  }

  const filter: Record<string, unknown> = {
    _id: productId,
    businessId,
    ownerId,
  };
  if (delta < 0) {
    filter.stockQuantity = { $gte: Math.abs(delta) };
  }

  const updated = await ProductModel.findOneAndUpdate(
    filter,
    {
      $inc: { stockQuantity: delta },
      $set: { trackStock: true },
    },
    { new: true }
  );

  if (!updated) {
    throw new AppError(
      409,
      'INSUFFICIENT_STOCK',
      `Cannot reduce stock by ${Math.abs(delta)}. Current stock is ${existing.stockQuantity} ${existing.unit || 'pcs'}.`
    );
  }

  const previousStock = Math.max(0, updated.stockQuantity - delta);
  const movement = await StockMovementModel.create({
    businessId,
    ownerId,
    productId: updated._id,
    productName: updated.name,
    productSku: updated.sku,
    type: 'adjustment',
    quantityDelta: delta,
    previousStock,
    newStock: updated.stockQuantity,
    reason: reason || 'Stock adjustment',
  });

  return {
    product: updated.toSafeProduct(),
    movement: movement.toSafeMovement(),
  };
}
