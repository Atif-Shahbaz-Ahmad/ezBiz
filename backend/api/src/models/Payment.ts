import mongoose, { Document, Schema, type Types } from 'mongoose';
import type { Payment, PaymentMethod } from '@ezbiz/types';

export interface IPaymentDocument extends Document {
  businessId: Types.ObjectId;
  ownerId: Types.ObjectId;
  orderId: Types.ObjectId;
  orderNumber: string;
  contactId?: Types.ObjectId;
  contactName?: string;
  amount: number;
  method: PaymentMethod;
  reference?: string;
  notes?: string;
  paidAt: Date;
  createdAt: Date;
  updatedAt: Date;
  toSafePayment(): Payment;
}

const paymentSchema = new Schema<IPaymentDocument>(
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
    orderId: {
      type: Schema.Types.ObjectId,
      ref: 'Order',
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
    amount: {
      type: Number,
      required: true,
      min: [0.01, 'Payment amount must be greater than 0'],
    },
    method: {
      type: String,
      enum: ['cash', 'bank_transfer', 'card', 'jazzcash', 'easypaisa', 'other'],
      default: 'cash',
    },
    reference: {
      type: String,
      trim: true,
      maxlength: [120, 'Reference cannot exceed 120 characters'],
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [500, 'Notes cannot exceed 500 characters'],
    },
    paidAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

paymentSchema.index({ businessId: 1, paidAt: -1 });
paymentSchema.index({ businessId: 1, orderId: 1, paidAt: -1 });

paymentSchema.methods.toSafePayment = function toSafePayment(): Payment {
  return {
    id: this._id.toString(),
    businessId: this.businessId.toString(),
    ownerId: this.ownerId.toString(),
    orderId: this.orderId.toString(),
    orderNumber: this.orderNumber,
    contactId: this.contactId ? this.contactId.toString() : undefined,
    contactName: this.contactName || undefined,
    amount: this.amount,
    method: this.method,
    reference: this.reference || undefined,
    notes: this.notes || undefined,
    paidAt: this.paidAt.toISOString(),
    createdAt: this.createdAt.toISOString(),
    updatedAt: this.updatedAt.toISOString(),
  };
};

export const PaymentModel = mongoose.model<IPaymentDocument>('Payment', paymentSchema);
