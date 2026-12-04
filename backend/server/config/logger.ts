import { env } from './env.ts';

type LogLevel = 'info' | 'warn' | 'error' | 'debug';

const REDACT_KEYS = new Set([
  'password',
  'newPassword',
  'passwordHash',
  'token',
  'secret',
  'passcode',
  'code',
  'authorization',
  'adminPasscodeHash',
]);

function sanitizeMeta(meta?: Record<string, unknown>): Record<string, unknown> | undefined {
  if (!meta) return undefined;
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(meta)) {
    if (REDACT_KEYS.has(k)) {
      clean[k] = '[REDACTED]';
    } else if (v && typeof v === 'object' && !Array.isArray(v)) {
      clean[k] = sanitizeMeta(v as Record<string, unknown>);
    } else {
      clean[k] = v;
    }
  }
  return clean;
}

function writeLog(level: LogLevel, message: string, meta?: Record<string, unknown>): void {
  if (env.isTest && level !== 'error') return;
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    message,
    ...(meta ? { meta: sanitizeMeta(meta) } : {}),
  };
  const line = JSON.stringify(entry);
  if (level === 'error') {
    console.error(line);
  } else {
    console.log(line);
  }
}

export const logger = {
  info: (message: string, meta?: Record<string, unknown>) => writeLog('info', message, meta),
  warn: (message: string, meta?: Record<string, unknown>) => writeLog('warn', message, meta),
  error: (message: string, meta?: Record<string, unknown>) => writeLog('error', message, meta),
  debug: (message: string, meta?: Record<string, unknown>) => writeLog('debug', message, meta),
};
