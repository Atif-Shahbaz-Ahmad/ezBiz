import mongoose, { Document, Schema, type Types } from 'mongoose';
import type { Contact, ContactType } from '@ezbiz/types';

export interface IContactDocument extends Document {
  businessId: Types.ObjectId;
  ownerId: Types.ObjectId;
  name: string;
  type: ContactType;
  phone?: string;
  email?: string;
  company?: string;
  address?: string;
  notes?: string;
  tags: string[];
  isArchived: boolean;
  createdAt: Date;
  updatedAt: Date;
  toSafeContact(): Contact;
}

const contactSchema = new Schema<IContactDocument>(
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
      required: [true, 'Contact name is required'],
      trim: true,
      minlength: [1, 'Contact name must be at least 1 character'],
      maxlength: [120, 'Contact name cannot exceed 120 characters'],
    },
    type: {
      type: String,
      enum: ['customer', 'vendor', 'both'],
      default: 'customer',
      required: true,
    },
    phone: {
      type: String,
      trim: true,
      maxlength: [30, 'Phone number cannot exceed 30 characters'],
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: [160, 'Email cannot exceed 160 characters'],
    },
    company: {
      type: String,
      trim: true,
      maxlength: [120, 'Company name cannot exceed 120 characters'],
    },
    address: {
      type: String,
      trim: true,
      maxlength: [300, 'Address cannot exceed 300 characters'],
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [1000, 'Notes cannot exceed 1000 characters'],
    },
    tags: {
      type: [String],
      default: [],
    },
    isArchived: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

contactSchema.index({ businessId: 1, isArchived: 1, createdAt: -1 });
contactSchema.index({ businessId: 1, type: 1 });
contactSchema.index({ businessId: 1, tags: 1 });

contactSchema.pre('validate', function normalizeFields() {
  if (typeof this.phone === 'string' && this.phone.trim() === '') {
    this.phone = undefined;
  }
  if (typeof this.email === 'string' && this.email.trim() === '') {
    this.email = undefined;
  }
  if (typeof this.company === 'string' && this.company.trim() === '') {
    this.company = undefined;
  }
  if (typeof this.address === 'string' && this.address.trim() === '') {
    this.address = undefined;
  }
  if (typeof this.notes === 'string' && this.notes.trim() === '') {
    this.notes = undefined;
  }
  if (Array.isArray(this.tags)) {
    const unique = new Set(
      this.tags
        .map((tag) => String(tag).trim())
        .filter((tag) => tag.length > 0)
        .slice(0, 15)
    );
    this.tags = Array.from(unique);
  }
});

contactSchema.methods.toSafeContact = function toSafeContact(): Contact {
  return {
    id: this._id.toString(),
    businessId: this.businessId.toString(),
    ownerId: this.ownerId.toString(),
    name: this.name,
    type: this.type,
    phone: this.phone || undefined,
    email: this.email || undefined,
    company: this.company || undefined,
    address: this.address || undefined,
    notes: this.notes || undefined,
    tags: Array.isArray(this.tags) ? this.tags : [],
    isArchived: Boolean(this.isArchived),
    createdAt: this.createdAt.toISOString(),
    updatedAt: this.updatedAt.toISOString(),
  };
};

export const ContactModel = mongoose.model<IContactDocument>('Contact', contactSchema);
