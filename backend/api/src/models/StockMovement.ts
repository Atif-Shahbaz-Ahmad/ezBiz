import mongoose, { Document, Schema, type Types } from 'mongoose';
import type { StockMovement, StockMovementType } from '@ezbiz/types';

export interface IStockMovementDocument extends Document {
  businessId: Types.ObjectId;
  ownerId: Types.ObjectId;
  productId: Types.ObjectId;
  productName: string;
  productSku?: string;
  type: StockMovementType;
  quantityDelta: number;
  previousStock: number;
  newStock: number;
  reason?: string;
  orderId?: Types.ObjectId;
  orderNumber?: string;
  createdAt: Date;
  updatedAt: Date;
  toSafeMovement(): StockMovement;
}

const stockMovementSchema = new Schema<IStockMovementDocument>(
  {
    businessId: {
      type: Schema.Types.ObjectId,
      ref: 'Business',
      required: true,
      index: true,
    },
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    productId: {
      type: Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
      index: true,
    },
    productName: {
      type: String,
      required: true,
      trim: true,
    },
    productSku: {
      type: String,
      trim: true,
    },
    type: {
      type: String,
      enum: ['restock', 'adjustment', 'order_deduction', 'order_restore', 'initial'],
      required: true,
    },
    quantityDelta: {
      type: Number,
      required: true,
    },
    previousStock: {
      type: Number,
      required: true,
      min: 0,
    },
    newStock: {
      type: Number,
      required: true,
      min: 0,
    },
    reason: {
      type: String,
      trim: true,
      maxlength: [300, 'Reason cannot exceed 300 characters'],
    },
    orderId: {
      type: Schema.Types.ObjectId,
      ref: 'Order',
      index: true,
    },
    orderNumber: {
      type: String,
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

stockMovementSchema.index({ businessId: 1, createdAt: -1 });
stockMovementSchema.index({ businessId: 1, productId: 1, createdAt: -1 });

stockMovementSchema.methods.toSafeMovement = function toSafeMovement(): StockMovement {
  return {
    id: this._id.toString(),
    businessId: this.businessId.toString(),
    ownerId: this.ownerId.toString(),
    productId: this.productId.toString(),
    productName: this.productName,
    productSku: this.productSku || undefined,
    type: this.type,
    quantityDelta: this.quantityDelta,
    previousStock: this.previousStock,
    newStock: this.newStock,
    reason: this.reason || undefined,
    orderId: this.orderId ? this.orderId.toString() : undefined,
    orderNumber: this.orderNumber || undefined,
    createdAt: this.createdAt.toISOString(),
  };
};

export const StockMovementModel = mongoose.model<IStockMovementDocument>(
  'StockMovement',
  stockMovementSchema
);
