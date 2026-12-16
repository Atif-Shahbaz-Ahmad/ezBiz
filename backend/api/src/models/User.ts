import bcrypt from 'bcryptjs';
import mongoose, { Document, Schema, type Types } from 'mongoose';
import {
  DEFAULT_USER_PREFERENCES,
  type AuthProvider,
  type AuthUser,
  type UserPreferences,
  type UserRole,
} from '@ezbiz/types';

export interface IUserDocument extends Document {
  name: string;
  fullName?: string;
  email: string;
  phoneNumber?: string;
  passwordHash?: string;
  provider: AuthProvider;
  googleId?: string;
  avatarUrl?: string;
  role: UserRole;
  onboardingCompleted: boolean;
  activeBusinessId?: Types.ObjectId;
  preferences?: UserPreferences;
  tokenVersion: number;
  passwordResetCodeHash?: string;
  passwordResetExpires?: Date;
  passwordResetAttempts?: number;
  createdAt: Date;
  updatedAt: Date;
  comparePassword(candidatePassword: string): Promise<boolean>;
  toSafeUser(): AuthUser;
}

const SALT_ROUNDS = 12;

const userSchema = new Schema<IUserDocument>(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [80, 'Name cannot exceed 80 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please provide a valid email address'],
    },
    passwordHash: {
      type: String,
      select: false,
    },
    provider: {
      type: String,
      enum: ['local', 'google'],
      default: 'local',
      required: true,
    },
    googleId: {
      type: String,
      sparse: true,
      index: true,
    },
    avatarUrl: {
      type: String,
      trim: true,
    },
    fullName: {
      type: String,
      trim: true,
      minlength: [2, 'Full name must be at least 2 characters'],
      maxlength: [80, 'Full name cannot exceed 80 characters'],
    },
    phoneNumber: {
      type: String,
      trim: true,
      maxlength: [25, 'Phone number cannot exceed 25 characters'],
    },
    role: {
      type: String,
      enum: ['owner', 'staff', 'admin'],
      default: 'owner',
      required: true,
    },
    onboardingCompleted: {
      type: Boolean,
      default: false,
      required: true,
    },
    activeBusinessId: {
      type: Schema.Types.ObjectId,
      ref: 'Business',
    },
    preferences: {
      theme: {
        type: String,
        enum: ['light', 'dark', 'system'],
        default: 'light',
      },
      language: {
        type: String,
        enum: ['en', 'ur', 'ps', 'sd', 'ar', 'hi'],
        default: 'en',
      },
      notifications: {
        lowStockAlerts: { type: Boolean, default: true },
        orderUpdates: { type: Boolean, default: true },
        paymentReminders: { type: Boolean, default: true },
        dailySummary: { type: Boolean, default: false },
      },
      invoiceDefaults: {
        defaultTaxRate: { type: Number, default: 0, min: 0, max: 100 },
        paymentTermsDays: { type: Number, default: 7, min: 0, max: 365 },
        invoiceFooterNote: {
          type: String,
          trim: true,
          maxlength: 300,
          default: 'Thank you for your business!',
        },
        showLogoOnInvoice: { type: Boolean, default: true },
      },
      biometricLockEnabled: {
        type: Boolean,
        default: false,
      },
    },
    // Incremented on password reset so previously issued JWTs stop working.
    tokenVersion: {
      type: Number,
      default: 0,
    },
    passwordResetCodeHash: {
      type: String,
      select: false,
    },
    passwordResetExpires: {
      type: Date,
      select: false,
    },
    passwordResetAttempts: {
      type: Number,
      select: false,
    },
  },
  {
    timestamps: true,
  }
);

userSchema.pre('validate', function syncFullNameAndName() {
  if (this.isModified('fullName') && this.fullName?.trim()) {
    this.name = this.fullName.trim();
  } else if (this.isModified('name') && this.name?.trim()) {
    this.fullName = this.name.trim();
  } else if (!this.fullName && this.name) {
    this.fullName = this.name;
  }
});

userSchema.pre('save', async function hashPasswordIfModified() {
  if (!this.isModified('passwordHash') || !this.passwordHash) {
    return;
  }

  // Avoid double-hashing if already a bcrypt hash
  if (this.passwordHash.startsWith('$2a$') || this.passwordHash.startsWith('$2b$')) {
    return;
  }

  const salt = await bcrypt.genSalt(SALT_ROUNDS);
  this.passwordHash = await bcrypt.hash(this.passwordHash, salt);
});

userSchema.methods.comparePassword = async function comparePassword(
  candidatePassword: string
): Promise<boolean> {
  if (!this.passwordHash) {
    return false;
  }
  return bcrypt.compare(candidatePassword, this.passwordHash);
};

userSchema.methods.toSafeUser = function toSafeUser(): AuthUser {
  const resolvedName = (this.fullName && this.fullName.trim()) || this.name;
  const prefs = this.preferences;
  const safePreferences: UserPreferences = {
    theme: prefs?.theme ?? DEFAULT_USER_PREFERENCES.theme,
    language: prefs?.language ?? DEFAULT_USER_PREFERENCES.language,
    notifications: {
      lowStockAlerts:
        prefs?.notifications?.lowStockAlerts ??
        DEFAULT_USER_PREFERENCES.notifications.lowStockAlerts,
      orderUpdates:
        prefs?.notifications?.orderUpdates ??
        DEFAULT_USER_PREFERENCES.notifications.orderUpdates,
      paymentReminders:
        prefs?.notifications?.paymentReminders ??
        DEFAULT_USER_PREFERENCES.notifications.paymentReminders,
      dailySummary:
        prefs?.notifications?.dailySummary ??
        DEFAULT_USER_PREFERENCES.notifications.dailySummary,
    },
    invoiceDefaults: {
      defaultTaxRate:
        prefs?.invoiceDefaults?.defaultTaxRate ??
        DEFAULT_USER_PREFERENCES.invoiceDefaults.defaultTaxRate,
      paymentTermsDays:
        prefs?.invoiceDefaults?.paymentTermsDays ??
        DEFAULT_USER_PREFERENCES.invoiceDefaults.paymentTermsDays,
      invoiceFooterNote:
        prefs?.invoiceDefaults?.invoiceFooterNote ??
        DEFAULT_USER_PREFERENCES.invoiceDefaults.invoiceFooterNote,
      showLogoOnInvoice:
        prefs?.invoiceDefaults?.showLogoOnInvoice ??
        DEFAULT_USER_PREFERENCES.invoiceDefaults.showLogoOnInvoice,
    },
    biometricLockEnabled:
      prefs?.biometricLockEnabled ?? DEFAULT_USER_PREFERENCES.biometricLockEnabled,
  };

  return {
    id: this._id.toString(),
    name: resolvedName,
    fullName: resolvedName,
    email: this.email,
    phoneNumber: this.phoneNumber || undefined,
    phone: this.phoneNumber || undefined,
    provider: this.provider,
    avatarUrl: this.avatarUrl || undefined,
    role: this.role ?? 'owner',
    onboardingCompleted: Boolean(this.onboardingCompleted),
    activeBusinessId: this.activeBusinessId ? this.activeBusinessId.toString() : undefined,
    preferences: safePreferences,
    createdAt: this.createdAt.toISOString(),
    updatedAt: this.updatedAt.toISOString(),
  };
};

export const UserModel = mongoose.model<IUserDocument>('User', userSchema);
