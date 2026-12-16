const SENSITIVE_KEYS = new Set([
  'password',
  'newPassword',
  'passwordHash',
  'passwordResetCodeHash',
  'code',
  'token',
  'idToken',
  'authorization',
  'jwtSecret',
  'secret',
  'pass',
  'smtpPass',
]);

function redact(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(redact);
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = SENSITIVE_KEYS.has(k) ? '[REDACTED]' : redact(v);
    }
    return out;
  }
  return value;
}

export const logger = {
  info(message: string, meta?: unknown): void {
    if (process.env.NODE_ENV === 'test') return;
    if (meta !== undefined) {
      console.log(`[INFO] ${message}`, redact(meta));
    } else {
      console.log(`[INFO] ${message}`);
    }
  },
  warn(message: string, meta?: unknown): void {
    if (process.env.NODE_ENV === 'test') return;
    if (meta !== undefined) {
      console.warn(`[WARN] ${message}`, redact(meta));
    } else {
      console.warn(`[WARN] ${message}`);
    }
  },
  error(message: string, meta?: unknown): void {
    if (process.env.NODE_ENV === 'test') return;
    if (meta !== undefined) {
      console.error(`[ERROR] ${message}`, redact(meta));
    } else {
      console.error(`[ERROR] ${message}`);
    }
  },
};
