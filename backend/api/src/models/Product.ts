import mongoose, { Document, Schema, type Types } from 'mongoose';
import type { Product } from '@ezbiz/types';

export interface IProductDocument extends Document {
  businessId: Types.ObjectId;
  ownerId: Types.ObjectId;
  name: string;
  sku?: string;
  category: string;
  description?: string;
  sellingPrice: number;
  costPrice?: number;
  unit: string;
  stockQuantity: number;
  reorderLevel: number;
  trackStock: boolean;
  isActive: boolean;
  imageUrl?: string;
  createdAt: Date;
  updatedAt: Date;
  toSafeProduct(): Product;
}

const productSchema = new Schema<IProductDocument>(
  {
    businessId: {
      type: Schema.Types.ObjectId,
      ref: 'Business',
      required: [true, 'Business ID is required'],
      index: true,
    },
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Owner ID is required'],
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true,
      minlength: [1, 'Product name must be at least 1 character'],
      maxlength: [120, 'Product name cannot exceed 120 characters'],
    },
    sku: {
      type: String,
      trim: true,
      uppercase: true,
      maxlength: [60, 'SKU cannot exceed 60 characters'],
    },
    category: {
      type: String,
      trim: true,
      default: 'General',
      maxlength: [60, 'Category cannot exceed 60 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [500, 'Description cannot exceed 500 characters'],
    },
    sellingPrice: {
      type: Number,
      required: [true, 'Selling price is required'],
      min: [0, 'Selling price cannot be negative'],
    },
    costPrice: {
      type: Number,
      min: [0, 'Cost price cannot be negative'],
    },
    unit: {
      type: String,
      trim: true,
      default: 'pcs',
      maxlength: [20, 'Unit cannot exceed 20 characters'],
    },
    stockQuantity: {
      type: Number,
      default: 0,
      min: [0, 'Stock quantity cannot be negative'],
    },
    reorderLevel: {
      type: Number,
      default: 5,
      min: [0, 'Reorder level cannot be negative'],
    },
    trackStock: {
      type: Boolean,
      default: false,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    imageUrl: {
      type: String,
      trim: true,
      maxlength: [500, 'Image URL cannot exceed 500 characters'],
    },
  },
  {
    timestamps: true,
  }
);

productSchema.index({ businessId: 1, createdAt: -1 });
productSchema.index(
  { businessId: 1, sku: 1 },
  {
    unique: true,
    partialFilterExpression: { sku: { $type: 'string' } },
  }
);

productSchema.pre('validate', function normalizeOptionalFields() {
  if (typeof this.sku === 'string' && this.sku.trim() === '') {
    this.sku = undefined;
  }
  if (typeof this.category === 'string' && this.category.trim() === '') {
    this.category = 'General';
  }
  if (typeof this.unit === 'string' && this.unit.trim() === '') {
    this.unit = 'pcs';
  }
});

productSchema.methods.toSafeProduct = function toSafeProduct(): Product {
  return {
    id: this._id.toString(),
    businessId: this.businessId.toString(),
    ownerId: this.ownerId.toString(),
    name: this.name,
    sku: this.sku || undefined,
    category: this.category || 'General',
    description: this.description || undefined,
    sellingPrice: this.sellingPrice,
    costPrice: this.costPrice !== undefined ? this.costPrice : undefined,
    unit: this.unit || 'pcs',
    stockQuantity: this.stockQuantity ?? 0,
    reorderLevel: this.reorderLevel ?? 5,
    trackStock: Boolean(this.trackStock),
    isActive: this.isActive ?? true,
    imageUrl: this.imageUrl || undefined,
    createdAt: this.createdAt.toISOString(),
    updatedAt: this.updatedAt.toISOString(),
  };
};

export const ProductModel = mongoose.model<IProductDocument>('Product', productSchema);
