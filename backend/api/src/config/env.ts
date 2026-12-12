import dotenv from 'dotenv';

dotenv.config();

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
  const mongodbUri = process.env.MONGODB_URI || '';
  const jwtSecret = process.env.JWT_SECRET || '';
  const jwtExpiresIn = process.env.JWT_EXPIRES_IN || '7d';
  const corsOrigins = parseCorsOrigins(process.env.CORS_ORIGINS);
  const googleClientId = process.env.GOOGLE_CLIENT_ID || '';
  const smtpPort = Number(process.env.SMTP_PORT || 587);

  if (nodeEnv !== 'test') {
    if (!mongodbUri) {
      throw new Error('MONGODB_URI environment variable is required.');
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
