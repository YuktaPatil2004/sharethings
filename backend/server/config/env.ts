import crypto from 'node:crypto';

export interface EnvConfig {
  port: number;
  nodeEnv: string;
  isProduction: boolean;
  isTest: boolean;
  appUrl: string;
  mongodbUri: string;
  mongodbUriConfigured: boolean;
  sessionSecret: string;
  paymentWebhookSecret: string;
  resendApiKey: string;
  emailFrom: string;
  adminPasscode: string;
  enableDemoAuth: boolean;
  corsOrigins: string[];
}

const fallbackSessionSecret = crypto.randomBytes(32).toString('hex');
const fallbackWebhookSecret = crypto.randomBytes(32).toString('hex');

export function loadEnv(): EnvConfig {
  const nodeEnv = (process.env.NODE_ENV || 'development').trim();
  const isProduction = nodeEnv === 'production';
  const isTest = nodeEnv === 'test';

  const sessionSecret = (process.env.SESSION_SECRET || '').trim();
  if (isProduction && sessionSecret.length < 32) {
    throw new Error('SESSION_SECRET must be at least 32 characters in production.');
  }

  const paymentWebhookSecret = (process.env.PAYMENT_WEBHOOK_SECRET || '').trim();
  const configuredMongoUri = (process.env.MONGODB_URI || '').trim();
  const mongodbUri =
    configuredMongoUri ||
    (isTest ? 'mongodb://127.0.0.1:27017/sharethings_test' : 'mongodb://127.0.0.1:27017/sharethings');

  const enableDemoRaw = (process.env.ENABLE_DEMO_AUTH || '').trim().toLowerCase();
  const enableDemoAuth = enableDemoRaw ? enableDemoRaw === 'true' : !isProduction;

  const corsRaw = (process.env.CORS_ORIGINS || '').trim();
  const corsOrigins = corsRaw
    ? corsRaw.split(',').map((s) => s.trim()).filter(Boolean)
    : [];

  return {
    port: Number(process.env.PORT) || 3000,
    nodeEnv,
    isProduction,
    isTest,
    appUrl: (process.env.APP_URL || 'http://localhost:3000').trim(),
    mongodbUri,
    mongodbUriConfigured: Boolean(configuredMongoUri),
    sessionSecret: sessionSecret || fallbackSessionSecret,
    paymentWebhookSecret: paymentWebhookSecret || fallbackWebhookSecret,
    resendApiKey: (process.env.RESEND_API_KEY || '').trim(),
    emailFrom: (process.env.EMAIL_FROM || '').trim(),
    adminPasscode: (process.env.ADMIN_PASSCODE || '').trim(),
    enableDemoAuth,
    corsOrigins,
  };
}

export const env = loadEnv();
