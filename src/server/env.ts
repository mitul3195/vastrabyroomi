import "server-only";
import { z } from "zod";

/**
 * Server-only environment. Never import this from a client component —
 * `server-only` makes the build fail if you do.
 */
const serverEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  /** `memory` runs the whole site on seed fixtures (dev, tests, CI). `appwrite` is production. */
  DATA_SOURCE: z.enum(["memory", "appwrite"]).default("memory"),

  APPWRITE_ENDPOINT: z.url().optional(),
  APPWRITE_PROJECT_ID: z.string().min(1).optional(),
  APPWRITE_API_KEY: z.string().min(1).optional(),
  APPWRITE_DATABASE_ID: z.string().min(1).default("vastra"),
  APPWRITE_ADMIN_TEAM_ID: z.string().min(1).default("admins"),
  /** The single storage bucket for all files (product images, screenshots, receipts). */
  APPWRITE_BUCKET_ID: z.string().min(1).default("files"),

  /** HMAC secret for signed order-access cookies (>= 32 chars). */
  ORDER_ACCESS_SECRET: z.string().min(32).optional(),
  /** Salt for hashing phone numbers before lookup. */
  PHONE_HASH_SALT: z.string().min(16).optional(),

  /**
   * PhonePe Payment Gateway (Standard Checkout v2). Enabled when client ID + secret are set.
   * Credentials come from the PhonePe Business Dashboard → Developer Settings.
   */
  PHONEPE_ENV: z.enum(["sandbox", "production"]).default("sandbox"),
  PHONEPE_CLIENT_ID: z.string().min(1).optional(),
  PHONEPE_CLIENT_SECRET: z.string().min(1).optional(),
  PHONEPE_CLIENT_VERSION: z.string().min(1).default("1"),
  /** Webhook credentials you choose in the dashboard (SHA256(username:password) auth header). */
  PHONEPE_WEBHOOK_USERNAME: z.string().min(1).optional(),
  PHONEPE_WEBHOOK_PASSWORD: z.string().min(1).optional(),

  TURNSTILE_SECRET_KEY: z.string().optional(),
  UPSTASH_REDIS_REST_URL: z.url().optional(),
  UPSTASH_REDIS_REST_TOKEN: z.string().optional(),
  SENTRY_DSN: z.url().optional(),
  /** Set by Vercel: "production" | "preview" | "development". */
  VERCEL_ENV: z.string().optional(),

  /**
   * DEV-ONLY admin login, used only when DATA_SOURCE=memory (no Appwrite Auth available).
   * Ignored when DATA_SOURCE=appwrite.
   */
  ADMIN_DEV_EMAIL: z.email().optional(),
  ADMIN_DEV_PASSWORD: z.string().min(12).optional(),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

function loadServerEnv(): ServerEnv {
  // `KEY=` lines (as copied from .env.example) arrive as "" — treat them as unset.
  const raw = Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== ""));
  const parsed = serverEnvSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error(`Invalid server environment:\n${z.prettifyError(parsed.error)}`);
  }
  const env = parsed.data;
  // The memory adapter keeps orders in process memory — on serverless they'd vanish between
  // requests. Refuse to build or run the live Vercel deployment without Appwrite.
  if (env.VERCEL_ENV === "production" && env.DATA_SOURCE !== "appwrite") {
    throw new Error(
      "Production deployments require DATA_SOURCE=appwrite (memory mode loses orders).",
    );
  }
  if (env.DATA_SOURCE === "appwrite") {
    const missing = (
      ["APPWRITE_ENDPOINT", "APPWRITE_PROJECT_ID", "APPWRITE_API_KEY"] as const
    ).filter((k) => !env[k]);
    if (missing.length) {
      throw new Error(`DATA_SOURCE=appwrite requires: ${missing.join(", ")}`);
    }
  }
  return env;
}

export const serverEnv = loadServerEnv();
