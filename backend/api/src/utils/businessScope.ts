import mongoose from 'mongoose';
import { AppError } from '../middleware/errorHandler';
import { BusinessModel, type IBusinessDocument } from '../models/Business';
import { UserModel } from '../models/User';

export function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function isDuplicateKeyError(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: number }).code === 11000
  );
}

export async function resolveActiveBusiness(userId: string): Promise<IBusinessDocument> {
  const user = await UserModel.findById(userId).select('activeBusinessId');
  if (!user) {
    throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');
  }

  let business: IBusinessDocument | null = null;
  if (user.activeBusinessId) {
    business = await BusinessModel.findOne({
      _id: user.activeBusinessId,
      ownerId: user._id,
    });
  }
  if (!business) {
    business = await BusinessModel.findOne({ ownerId: user._id });
  }

  if (!business) {
    throw new AppError(
      404,
      'BUSINESS_NOT_FOUND',
      'No active business profile found. Complete business onboarding first.'
    );
  }

  return business;
}

export async function resolveActiveBusinessId(
  userId: string
): Promise<mongoose.Types.ObjectId> {
  const business = await resolveActiveBusiness(userId);
  return business._id as mongoose.Types.ObjectId;
}

export async function allocateNextOrderNumber(
  businessId: mongoose.Types.ObjectId
): Promise<string> {
  const updated = await BusinessModel.findByIdAndUpdate(
    businessId,
    { $inc: { orderSequence: 1 } },
    { new: true }
  ).select('orderSequence');

  const seq = updated?.orderSequence ?? 1;
  return `ORD-${String(seq).padStart(4, '0')}`;
}
