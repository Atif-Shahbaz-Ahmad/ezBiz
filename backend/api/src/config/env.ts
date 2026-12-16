import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

function loadEnvFiles(): void {
  const candidates = [
    // Resolves to backend/api/.env from both src/config/env.ts and dist/config/env.js
    path.resolve(__dirname, '../../.env'),
    path.resolve(process.cwd(), '.env'),
    path.resolve(process.cwd(), 'backend/api/.env'),
  ];

  const seen = new Set<string>();
  for (const envPath of candidates) {
    const normalized = path.normalize(envPath);
    if (seen.has(normalized)) continue;
    seen.add(normalized);
    if (fs.existsSync(normalized)) {
      dotenv.config({ path: normalized, override: false });
    }
  }
}

loadEnvFiles();

export interface SmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
}

export interface EnvConfig {
  port: number;
  nodeEnv: string;
  mongodbUri: string;
  jwtSecret: string;
  jwtExpiresIn: string;
  corsOrigins: string[];
  googleClientId: string;
  smtp: SmtpConfig;
}

function parseCorsOrigins(raw: string | undefined): string[] {
  if (!raw || !raw.trim()) {
    return ['http://localhost:8081', 'http://localhost:19006'];
  }
  return raw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

export function getEnvConfig(): EnvConfig {
  const nodeEnv = process.env.NODE_ENV || 'development';
  const port = Number(process.env.PORT || 5000);
  const mongodbUri = (
    process.env.MONGODB_URI ||
    process.env.MONGO_URI ||
    process.env.DATABASE_URL ||
    ''
  ).trim();
  const jwtSecret = process.env.JWT_SECRET || '';
  const jwtExpiresIn = process.env.JWT_EXPIRES_IN || '7d';
  const corsOrigins = parseCorsOrigins(process.env.CORS_ORIGINS);
  const googleClientId = process.env.GOOGLE_CLIENT_ID || '';
  const smtpPort = Number(process.env.SMTP_PORT || 587);

  if (nodeEnv !== 'test') {
    if (!mongodbUri) {
      throw new Error(
        'MONGODB_URI environment variable is required. Set it in backend/api/.env (e.g. mongodb://127.0.0.1:27017/ezbiz).'
      );
    }
    if (!jwtSecret) {
      throw new Error('JWT_SECRET environment variable is required.');
    }
  }

  return {
    port: Number.isNaN(port) ? 5000 : port,
    nodeEnv,
    mongodbUri,
    jwtSecret,
    jwtExpiresIn,
    corsOrigins,
    googleClientId,
    smtp: {
      host: (process.env.SMTP_HOST || '').trim(),
      port: Number.isNaN(smtpPort) ? 587 : smtpPort,
      secure: (process.env.SMTP_SECURE || '').trim().toLowerCase() === 'true',
      user: (process.env.SMTP_USER || '').trim(),
      pass: process.env.SMTP_PASS || '',
      from: (process.env.EMAIL_FROM || '').trim(),
    },
  };
}
