import bcrypt from 'bcryptjs';
import mongoose, { Document, Schema } from 'mongoose';
import type { AuthProvider, AuthUser } from '@ezbiz/types';

export interface IUserDocument extends Document {
  name: string;
  email: string;
  passwordHash?: string;
  provider: AuthProvider;
  googleId?: string;
  avatarUrl?: string;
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
  return {
    id: this._id.toString(),
    name: this.name,
    email: this.email,
    provider: this.provider,
    avatarUrl: this.avatarUrl,
    createdAt: this.createdAt.toISOString(),
    updatedAt: this.updatedAt.toISOString(),
  };
};

export const UserModel = mongoose.model<IUserDocument>('User', userSchema);
