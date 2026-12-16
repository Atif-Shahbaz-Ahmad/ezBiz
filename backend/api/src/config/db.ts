import mongoose from 'mongoose';
import { logger } from '../utils/logger';

export interface MongoTargetSummary {
  targetType: 'atlas' | 'local-persistent' | 'remote-persistent' | 'unknown';
  host: string;
  database: string;
}

export function describeMongoTarget(uri: string): MongoTargetSummary {
  try {
    const normalized = uri.trim();
    const isSrv = normalized.startsWith('mongodb+srv://');
    const withoutScheme = normalized.replace(/^mongodb(\+srv)?:\/\//i, '');
    const atIndex = withoutScheme.lastIndexOf('@');
    const hostAndPath = atIndex >= 0 ? withoutScheme.slice(atIndex + 1) : withoutScheme;
    const slashIndex = hostAndPath.indexOf('/');
    const host = (slashIndex >= 0 ? hostAndPath.slice(0, slashIndex) : hostAndPath).split('?')[0] || 'unknown';
    const rawDb = slashIndex >= 0 ? hostAndPath.slice(slashIndex + 1).split('?')[0] : '';
    const database = rawDb || '(default)';

    const isLocalHost = /^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(:\d+)?$/i.test(host);
    const targetType = isSrv
      ? 'atlas'
      : isLocalHost
        ? 'local-persistent'
        : 'remote-persistent';

    return { targetType, host, database };
  } catch {
    return { targetType: 'unknown', host: 'unknown', database: 'unknown' };
  }
}

export async function connectDatabase(uri: string): Promise<void> {
  if (mongoose.connection.readyState === 1) {
    return;
  }

  const target = describeMongoTarget(uri);
  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 8000,
  });

  logger.info('Connected to MongoDB', {
    mode: target.targetType,
    host: mongoose.connection.host || target.host,
    database: mongoose.connection.name || target.database,
  });
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    logger.info('Disconnected from MongoDB');
  }
}
