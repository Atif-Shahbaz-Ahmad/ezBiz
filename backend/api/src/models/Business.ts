import mongoose, { Document, Schema, type Types } from 'mongoose';
import type { BusinessAddress, BusinessProfile } from '@ezbiz/types';

export interface IBusinessDocument extends Document {
  ownerId: Types.ObjectId;
  businessName: string;
  businessCategory: string;
  description?: string;
  contactEmail: string;
  contactPhone: string;
  address: BusinessAddress;
  currency: string;
  logoUrl?: string;
  taxId?: string;
  defaultTaxRate: number;
  defaultLowStockThreshold: number;
  paymentTermsDays: number;
  invoiceFooterNote: string;
  showLogoOnInvoice: boolean;
  isActive: boolean;
  orderSequence: number;
  createdAt: Date;
  updatedAt: Date;
  toSafeBusiness(): BusinessProfile;
}

const businessAddressSchema = new Schema<BusinessAddress>(
  {
    street: {
      type: String,
      trim: true,
      maxlength: [160, 'Street address cannot exceed 160 characters'],
    },
    city: {
      type: String,
      required: [true, 'City is required'],
      trim: true,
      minlength: [2, 'City must be at least 2 characters'],
      maxlength: [80, 'City cannot exceed 80 characters'],
    },
    state: {
      type: String,
      trim: true,
      maxlength: [80, 'State cannot exceed 80 characters'],
    },
    country: {
      type: String,
      trim: true,
      maxlength: [80, 'Country cannot exceed 80 characters'],
    },
  },
  { _id: false }
);

const businessSchema = new Schema<IBusinessDocument>(
  {
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Owner ID is required'],
      unique: true,
      index: true,
    },
    businessName: {
      type: String,
      required: [true, 'Business name is required'],
      trim: true,
      minlength: [2, 'Business name must be at least 2 characters'],
      maxlength: [120, 'Business name cannot exceed 120 characters'],
    },
    businessCategory: {
      type: String,
      required: [true, 'Business category is required'],
      trim: true,
      minlength: [2, 'Business category must be at least 2 characters'],
      maxlength: [60, 'Business category cannot exceed 60 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [500, 'Description cannot exceed 500 characters'],
    },
    contactEmail: {
      type: String,
      required: [true, 'Contact email is required'],
      trim: true,
      lowercase: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please provide a valid contact email address'],
    },
    contactPhone: {
      type: String,
      required: [true, 'Contact phone is required'],
      trim: true,
      minlength: [7, 'Contact phone must be at least 7 characters'],
      maxlength: [25, 'Contact phone cannot exceed 25 characters'],
    },
    address: {
      type: businessAddressSchema,
      required: [true, 'Address with city is required'],
    },
    currency: {
      type: String,
      trim: true,
      uppercase: true,
      default: 'PKR',
      minlength: [3, 'Currency code must be at least 3 characters'],
      maxlength: [10, 'Currency code cannot exceed 10 characters'],
    },
    logoUrl: {
      type: String,
      trim: true,
      maxlength: [500, 'Logo URL cannot exceed 500 characters'],
    },
    taxId: {
      type: String,
      trim: true,
      maxlength: [60, 'Tax / NTN ID cannot exceed 60 characters'],
    },
    defaultTaxRate: {
      type: Number,
      default: 0,
      min: [0, 'Default tax rate cannot be negative'],
      max: [100, 'Default tax rate cannot exceed 100%'],
    },
    defaultLowStockThreshold: {
      type: Number,
      default: 5,
      min: [0, 'Default low-stock threshold cannot be negative'],
    },
    paymentTermsDays: {
      type: Number,
      default: 7,
      min: [0, 'Payment terms cannot be negative'],
      max: [365, 'Payment terms cannot exceed 365 days'],
    },
    invoiceFooterNote: {
      type: String,
      trim: true,
      maxlength: [300, 'Invoice footer note cannot exceed 300 characters'],
      default: 'Thank you for your business!',
    },
    showLogoOnInvoice: {
      type: Boolean,
      default: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    orderSequence: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: true,
  }
);

businessSchema.index({ ownerId: 1, isActive: 1 });

businessSchema.methods.toSafeBusiness = function toSafeBusiness(): BusinessProfile {
  return {
    id: this._id.toString(),
    ownerId: this.ownerId.toString(),
    businessName: this.businessName,
    businessCategory: this.businessCategory,
    description: this.description || undefined,
    contactEmail: this.contactEmail,
    contactPhone: this.contactPhone,
    address: {
      street: this.address?.street || undefined,
      city: this.address.city,
      state: this.address?.state || undefined,
      country: this.address?.country || undefined,
    },
    currency: this.currency || 'PKR',
    logoUrl: this.logoUrl || undefined,
    taxId: this.taxId || undefined,
    defaultTaxRate: this.defaultTaxRate ?? 0,
    defaultLowStockThreshold: this.defaultLowStockThreshold ?? 5,
    paymentTermsDays: this.paymentTermsDays ?? 7,
    invoiceFooterNote: this.invoiceFooterNote || 'Thank you for your business!',
    showLogoOnInvoice: this.showLogoOnInvoice ?? true,
    isActive: this.isActive ?? true,
    createdAt: this.createdAt.toISOString(),
    updatedAt: this.updatedAt.toISOString(),
  };
};

export const BusinessModel = mongoose.model<IBusinessDocument>('Business', businessSchema);
