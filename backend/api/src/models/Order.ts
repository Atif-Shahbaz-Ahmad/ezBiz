import mongoose, { Document, Schema, type Types } from 'mongoose';
import type { Order, OrderDiscountType, OrderItem, OrderStatus, PaymentStatus } from '@ezbiz/types';

export interface IOrderItemSubdoc {
  productId: Types.ObjectId;
  productName: string;
  sku?: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  discount: number;
  lineTotal: number;
  trackStock: boolean;
}

export interface IOrderDocument extends Document {
  businessId: Types.ObjectId;
  ownerId: Types.ObjectId;
  orderNumber: string;
  contactId?: Types.ObjectId;
  contactName?: string;
  contactPhone?: string;
  items: IOrderItemSubdoc[];
  subtotal: number;
  discountType: OrderDiscountType;
  discountValue: number;
  discountAmount: number;
  taxRate: number;
  taxAmount: number;
  totalAmount: number;
  paidAmount: number;
  balanceDue: number;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  stockDeducted: boolean;
  notes?: string;
  completedAt?: Date;
  cancelledAt?: Date;
  createdAt: Date;
  updatedAt: Date;
  toSafeOrder(): Order;
}

const orderItemSchema = new Schema<IOrderItemSubdoc>(
  {
    productId: {
      type: Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    productName: {
      type: String,
      required: true,
      trim: true,
    },
    sku: {
      type: String,
      trim: true,
    },
    unit: {
      type: String,
      trim: true,
      default: 'pcs',
    },
    quantity: {
      type: Number,
      required: true,
      min: [0.0001, 'Quantity must be positive'],
    },
    unitPrice: {
      type: Number,
      required: true,
      min: [0, 'Unit price cannot be negative'],
    },
    discount: {
      type: Number,
      default: 0,
      min: [0, 'Discount cannot be negative'],
    },
    lineTotal: {
      type: Number,
      required: true,
      min: [0, 'Line total cannot be negative'],
    },
    trackStock: {
      type: Boolean,
      default: false,
    },
  },
  { _id: false }
);

const orderSchema = new Schema<IOrderDocument>(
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
    orderNumber: {
      type: String,
      required: true,
      trim: true,
    },
    contactId: {
      type: Schema.Types.ObjectId,
      ref: 'Contact',
      index: true,
    },
    contactName: {
      type: String,
      trim: true,
    },
    contactPhone: {
      type: String,
      trim: true,
    },
    items: {
      type: [orderItemSchema],
      validate: {
        validator: (arr: IOrderItemSubdoc[]) => Array.isArray(arr) && arr.length > 0,
        message: 'Order must contain at least one item.',
      },
    },
    subtotal: {
      type: Number,
      required: true,
      min: 0,
    },
    discountType: {
      type: String,
      enum: ['fixed', 'percent'],
      default: 'fixed',
    },
    discountValue: {
      type: Number,
      default: 0,
      min: 0,
    },
    discountAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    taxRate: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    taxAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    paidAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    balanceDue: {
      type: Number,
      required: true,
      min: 0,
    },
    status: {
      type: String,
      enum: ['pending', 'completed', 'cancelled'],
      default: 'pending',
      index: true,
    },
    paymentStatus: {
      type: String,
      enum: ['unpaid', 'partial', 'paid'],
      default: 'unpaid',
      index: true,
    },
    stockDeducted: {
      type: Boolean,
      default: false,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [1000, 'Order notes cannot exceed 1000 characters'],
    },
    completedAt: {
      type: Date,
    },
    cancelledAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

orderSchema.index({ businessId: 1, orderNumber: 1 }, { unique: true });
orderSchema.index({ businessId: 1, status: 1, createdAt: -1 });
orderSchema.index({ businessId: 1, contactId: 1, createdAt: -1 });
orderSchema.index({ businessId: 1, createdAt: -1 });

orderSchema.methods.toSafeOrder = function toSafeOrder(): Order {
  const safeItems: OrderItem[] = (this.items || []).map((item: IOrderItemSubdoc) => ({
    productId: item.productId.toString(),
    productName: item.productName,
    sku: item.sku || undefined,
    unit: item.unit || 'pcs',
    quantity: item.quantity,
    unitPrice: item.unitPrice,
    discount: item.discount ?? 0,
    lineTotal: item.lineTotal,
    trackStock: Boolean(item.trackStock),
  }));

  return {
    id: this._id.toString(),
    businessId: this.businessId.toString(),
    ownerId: this.ownerId.toString(),
    orderNumber: this.orderNumber,
    contactId: this.contactId ? this.contactId.toString() : undefined,
    contactName: this.contactName || undefined,
    contactPhone: this.contactPhone || undefined,
    items: safeItems,
    subtotal: this.subtotal,
    discountType: this.discountType || 'fixed',
    discountValue: this.discountValue ?? 0,
    discountAmount: this.discountAmount ?? 0,
    taxRate: this.taxRate ?? 0,
    taxAmount: this.taxAmount ?? 0,
    totalAmount: this.totalAmount,
    paidAmount: this.paidAmount ?? 0,
    balanceDue: this.balanceDue,
    status: this.status,
    paymentStatus: this.paymentStatus,
    stockDeducted: Boolean(this.stockDeducted),
    notes: this.notes || undefined,
    completedAt: this.completedAt ? this.completedAt.toISOString() : undefined,
    cancelledAt: this.cancelledAt ? this.cancelledAt.toISOString() : undefined,
    createdAt: this.createdAt.toISOString(),
    updatedAt: this.updatedAt.toISOString(),
  };
};

export const OrderModel = mongoose.model<IOrderDocument>('Order', orderSchema);
