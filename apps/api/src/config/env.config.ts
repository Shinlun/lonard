import { join } from 'node:path'
import dotenvx from '@dotenvx/dotenvx'
import { z } from 'zod'

// Load environment variables
const nodeEnv = process.env.NODE_ENV || 'development'
if (nodeEnv === 'test') {
  dotenvx.config({ path: join(process.cwd(), '.env.example') })
}
else {
  dotenvx.config()
}

export const configValidationSchema = z.object({
  // Environment
  NODE_ENV: z.enum(['development', 'test', 'develop', 'demo', 'production']).default('development'),

  // API
  API_PORT: z.coerce.number(),

  // Database
  DATABASE_PASSWORD: z.string(),
  DATABASE_USER: z.string(),
  DATABASE_NAME: z.string(),
  DATABASE_HOST: z.string(),
  DATABASE_PORT: z.coerce.number(),

  // BetterAuth
  BETTER_AUTH_SECRET: z.string(),
  TRUSTED_ORIGINS: z.string().transform(val => val.split(',')),

  // First admin account, created at startup when there is no admin. No default: it would be public
  INITIAL_ADMIN_EMAIL: z.string().optional().transform(val => val?.trim().toLowerCase() || undefined).pipe(z.email().optional()),
  INITIAL_ADMIN_PASSWORD: z.string().optional().transform(val => val || undefined).pipe(z.string().min(12).optional()),

  // Clients
  CLIENTS_WEB_APP_URL: z.string(),

  // Email - Mailjet
  SEND_EMAILS: z.enum(['true', 'false']).default('false').transform(val => val === 'true'),
  MAILJET_API_KEY: z.string(),
  MAILJET_SECRET_KEY: z.string(),
  FROM_EMAIL: z.string(),
  FROM_NAME: z.string(),

  // Mailjet templates
  MAILJET_BASE_TEMPLATE_ID: z.coerce.number(),
  MAILJET_PERIODIC_RECAP_TEMPLATE_ID: z.coerce.number(),

  // Scheduled email cron expressions - server-local TZ
  RECAP_CRON: z.string().default('0 18 * * 0'),
  EVENT_REMINDERS_CRON: z.string().default('0 17 * * *'),

  // File storage
  STORAGE_ENDPOINT: z.string(),
  STORAGE_ACCESS_KEY: z.string(),
  STORAGE_SECRET_KEY: z.string(),
  STORAGE_BUCKET: z.string(),
  STORAGE_PORT: z.coerce.number().optional(),
  STORAGE_REGION: z.string().default('fr-par'),
  // STORAGE_USE_SSL: z.coerce.boolean().default(false),
  STORAGE_USE_SSL: z.enum(['true', 'false']).default('false').transform(val => val === 'true'),

  // Assistant (Claude)
  ASSISTANT_ENABLED: z.enum(['true', 'false']).default('false').transform(val => val === 'true'),
  // Empty means no key: the assistant is disabled
  ANTHROPIC_API_KEY: z.string().optional().transform(val => val || undefined),
  ASSISTANT_MONTHLY_BUDGET_USD: z.coerce.number().min(0).default(100),
  ASSISTANT_USER_MONTHLY_BUDGET_USD: z.coerce.number().min(0).default(20),
  ASSISTANT_BUDGET_RESET_DAY: z.coerce.number().int().min(1).max(31).default(1),
  // Encrypts the personal keys of the accounts. Empty: personal keys are unavailable
  ASSISTANT_KEY_ENCRYPTION_SECRET: z.string().optional().transform(val => val || undefined).pipe(z.string().min(32).optional()),
})

export type ConfigSchema = z.infer<typeof configValidationSchema>

const configParsed = configValidationSchema.safeParse(process.env)

if (!configParsed.success) {
  throw new Error(
    `Invalid environment variables: ${JSON.stringify(
      configParsed.error.format(),
      null,
      4,
    )}`,
  )
}

export const config = {
  env: configParsed.data.NODE_ENV,
  apiPort: configParsed.data.API_PORT,
  betterAuth: {
    secret: configParsed.data.BETTER_AUTH_SECRET,
    trustedOrigins: configParsed.data.TRUSTED_ORIGINS,
  },
  initialAdmin: {
    email: configParsed.data.INITIAL_ADMIN_EMAIL,
    password: configParsed.data.INITIAL_ADMIN_PASSWORD,
  },
  database: {
    password: configParsed.data.DATABASE_PASSWORD,
    user: configParsed.data.DATABASE_USER,
    name: configParsed.data.DATABASE_NAME,
    host: configParsed.data.DATABASE_HOST,
    port: configParsed.data.DATABASE_PORT,
    connectionStringUrl: `postgresql://${configParsed.data.DATABASE_USER}:${configParsed.data.DATABASE_PASSWORD}@${configParsed.data.DATABASE_HOST}:${configParsed.data.DATABASE_PORT}/${configParsed.data.DATABASE_NAME}`,
  },
  storage: {
    endpoint: configParsed.data.STORAGE_ENDPOINT,
    accessKey: configParsed.data.STORAGE_ACCESS_KEY,
    secretKey: configParsed.data.STORAGE_SECRET_KEY,
    bucket: configParsed.data.STORAGE_BUCKET,
    region: configParsed.data.STORAGE_REGION,
    port: configParsed.data.STORAGE_PORT,
    useSSL: configParsed.data.STORAGE_USE_SSL,
  },
  email: {
    sendEmail: configParsed.data.SEND_EMAILS,
    apiKey: configParsed.data.MAILJET_API_KEY,
    apiSecret: configParsed.data.MAILJET_SECRET_KEY,
    fromEmail: configParsed.data.FROM_EMAIL,
    fromName: configParsed.data.FROM_NAME,
    templates: {
      base: configParsed.data.MAILJET_BASE_TEMPLATE_ID,
      recap: configParsed.data.MAILJET_PERIODIC_RECAP_TEMPLATE_ID,
    },
  },
  clients: {
    webApp: {
      url: configParsed.data.CLIENTS_WEB_APP_URL,
    },
  },
  assistant: {
    enabled: configParsed.data.ASSISTANT_ENABLED,
    // Read only through getAssistantApiKey() (modules/assistant/assistant-api-key.ts)
    anthropicApiKey: configParsed.data.ANTHROPIC_API_KEY,
    monthlyBudgetUsd: configParsed.data.ASSISTANT_MONTHLY_BUDGET_USD,
    userMonthlyBudgetUsd: configParsed.data.ASSISTANT_USER_MONTHLY_BUDGET_USD,
    budgetResetDay: configParsed.data.ASSISTANT_BUDGET_RESET_DAY,
    // Read only through getKeyEncryptionSecret() (modules/assistant/assistant-api-key.ts)
    keyEncryptionSecret: configParsed.data.ASSISTANT_KEY_ENCRYPTION_SECRET,
  },
  scheduledEmails: {
    weeklyRecap: {
      cron: configParsed.data.RECAP_CRON,
    },
    eventReminders: {
      cron: configParsed.data.EVENT_REMINDERS_CRON,
    },
  },
} as const
